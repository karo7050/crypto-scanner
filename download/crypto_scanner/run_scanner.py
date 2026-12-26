"""
اجرای معماری جدید: اسکنر + مغز
Scanner + Brain Runner

جریان:
1. اسکنر تمام کوین‌ها را تحلیل می‌کند (Python - سریع)
2. مغز تصمیم‌های LONG/SHORT را بررسی می‌کند (LLM - هوشمند)
3. نتایج به تلگرام ارسال می‌شود
4. فرصت‌ها در watchlist ثبت می‌شوند
5. تصمیمات در memory ذخیره می‌شوند
"""
import sys, os, time, logging

os.environ['TZ'] = 'Asia/Tehran'
try:
    time.tzset()
except AttributeError:
    pass

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config
from data_fetcher import DataFetcher
from scanner import UnifiedScanner
from brain import ReviewBrain
from chart_generator import ChartGenerator
from core.data_models import Decision
from telegram_sender import TelegramSender
from events_calendar import EconomicEventsCalendar
from news_agent import NewsAgent
from database import Database

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler(
            os.path.join(config.OUTPUT_DIR, f'scanner_{config.tehran_now().strftime("%Y%m%d")}.log'),
            encoding='utf-8'
        ),
    ]
)
logger = logging.getLogger(__name__)


def run():
    """اجرای کامل"""
    start = time.time()
    logger.info("=" * 60)
    logger.info(f"اسکنر + مغز - {config.tehran_now_str()}")
    logger.info("=" * 60)

    # 1. راه‌اندازی
    fetcher = DataFetcher()
    scanner = UnifiedScanner(fetcher)
    brain = ReviewBrain()
    tg = TelegramSender()

    # 2. دریافت کوین‌ها
    logger.info("گام 1: دریافت لیست کوین‌ها...")
    coins = fetcher.fetch_top_market_cap_coins()
    if not coins:
        logger.error("هیچ کوینی یافت نشد")
        return False
    logger.info(f"تعداد: {len(coins)}")

    # 3. اسکن
    logger.info("گام 2: اسکن بازار...")
    decisions = scanner.scan_market(coins)

    # 4. مغز بررسی می‌کند
    logger.info("گام 3: بررسی مغز...")
    for d in decisions:
        if d.decision in [Decision.LONG, Decision.SHORT]:
            d = brain.review(d)

    # 5. رویدادها
    logger.info("گام 4: رویدادهای اقتصادی...")
    cal = EconomicEventsCalendar()
    events = cal.get_upcoming_events(hours_ahead=24)
    event_guidance = cal.get_event_guidance(events)

    # 6. ارسال تلگرام
    logger.info("گام 5: ارسال به تلگرام...")
    duration = time.time() - start
    scan_summary = {
        'total_scanned': len(coins),
        'successful': len(decisions),
        'long_count': sum(1 for d in decisions if d.decision == Decision.LONG),
        'short_count': sum(1 for d in decisions if d.decision == Decision.SHORT),
        'duration_sec': duration,
    }
    logger.info(f"لانگ: {scan_summary['long_count']} | شورت: {scan_summary['short_count']}")

    if tg.is_configured():
        # تولید گزارش PDF + Excel
        logger.info("گام 5a: تولید گزارش PDF + Excel...")
        try:
            from report import ReportGenerator
            # تبدیل decisions به فرمت قدیمی برای گزارش
            signals = {'long': [], 'short': []}
            all_scored = []
            for d in decisions:
                coin_data = {'base': d.symbol.replace('/USDT', ''), 'name': d.symbol.replace('/USDT', ''), 'symbol': d.symbol, 'market_cap': 0}
                score_data = {
                    'coin': coin_data,
                    'long_score': d.confidence * 100 if d.decision == Decision.LONG else 0,
                    'short_score': d.confidence * 100 if d.decision == Decision.SHORT else 0,
                    'setup': {
                        'entry_price': d.entry_price,
                        'stop_loss': d.stop_loss,
                        'target_1': d.target_1,
                        'target_2': d.target_2,
                        'target_3': d.target_3,
                        'risk_reward': d.risk_reward,
                        'stop_pct': abs(d.entry_price - d.stop_loss) / d.entry_price * 100 if d.entry_price > 0 else 0,
                        'current_price': d.entry_price,
                        'entry_strategy': d.brain_reasoning[:60] if d.brain_reasoning else '',
                        'stop_reason': '',
                        'target_1_reason': '',
                        'target_2_reason': '',
                        'target_3_reason': '',
                    },
                    'long_reasons': d.reasons_pro if d.decision == Decision.LONG else [],
                    'short_reasons': d.reasons_pro if d.decision == Decision.SHORT else [],
                    'trend_alignment': {'overall_bias': '', 'trend_dirs': {}, 'alignment_pct': 0},
                    'structure': {'overall_structure': ''},
                    'state_1h': {'rsi': 0, 'trend_dir': ''},
                    'state_15m': {},
                    'order_book': {},
                    '_oi_data': getattr(d, 'data', {}).get('coinalyze', {}),
                    '_flow_data': {},
                    '_btc_data': {},
                    'volume_entry': {},
                }
                all_scored.append(score_data)
                if d.decision == Decision.LONG:
                    signals['long'].append(score_data)
                elif d.decision == Decision.SHORT:
                    signals['short'].append(score_data)

            excel_path = ReportGenerator.generate(signals, all_scored, scan_summary)
            logger.info(f"✓ Excel: {excel_path}")

            try:
                from pdf_report import generate_pdf
                pdf_path = generate_pdf(signals, all_scored, scan_summary)
                logger.info(f"✓ PDF: {pdf_path}")

                # ارسال PDF به تلگرام
                import os
                if os.path.exists(pdf_path):
                    tg.send_document(pdf_path, f"📊 گزارش کامل PDF - {config.tehran_now_str('%H:%M')}")
                    logger.info("✓ PDF ارسال شد")
                if os.path.exists(excel_path):
                    tg.send_document(excel_path, f"📋 فایل Excel - {config.tehran_now_str('%H:%M')}")
                    logger.info("✓ Excel ارسال شد")
            except Exception as e:
                logger.warning(f"PDF خطا: {e}")
        except Exception as e:
            logger.warning(f"گزارش خطا: {e}")

        # ارسال پیام متنی واچ‌لیست
        tg.send_multi_agent_report(decisions, scan_summary, event_guidance)
        logger.info("✓ واچ‌لیست ارسال شد")

        # تولید و ارسال نمودار برای سیگنال‌های LONG/SHORT
        logger.info("گام 5b: تولید نمودارها...")
        for d in decisions:
            if d.decision in [Decision.LONG, Decision.SHORT] and d.entry_price > 0:
                try:
                    # دریافت داده برای نمودار
                    coin_info = next((c for c in coins if c['symbol'] == d.symbol), None)
                    if coin_info:
                        tf_data = fetcher.fetch_all_timeframes(d.symbol)
                        df_1h = tf_data.get('1h')
                        if df_1h is not None:
                            # دریافت Coinalyze data
                            from coinalyze_data import CoinalyzeData
                            ca_data = CoinalyzeData.get_current_data(coin_info['base'])

                            # تولید نمودار
                            chart_path = ChartGenerator.generate_chart(coin_info, d, df_1h, None, ca_data)
                            if chart_path and os.path.exists(chart_path):
                                # ارسال به تلگرام
                                direction_emoji = '🟢' if d.decision == Decision.LONG else '🔴'
                                caption = f"{direction_emoji} {d.symbol} | {d.decision.value} | اعتماد: {d.confidence:.0%}"
                                tg.send_document(chart_path, caption)
                                logger.info(f"  📊 نمودار {d.symbol} ارسال شد")
                                time.sleep(1)
                except Exception as e:
                    logger.warning(f"خطا در نمودار {d.symbol}: {e}")

    # 7. ثبت در watchlist
    logger.info("گام 6: به‌روزرسانی watchlist...")
    for d in decisions:
        if d.decision in [Decision.LONG, Decision.SHORT] and d.entry_price > 0:
            scanner.wl.add_coin(
                symbol=d.symbol,
                direction=d.decision.value,
                entry_price=d.entry_price,
                stop_loss=d.stop_loss,
                targets=[d.target_1, d.target_2, d.target_3],
                signal_strength=d.signal_strength,
            )
    logger.info(f"Watchlist: {len(scanner.wl.get_active_coins())} کوین فعال")

    # 8. ثبت در memory
    for d in decisions:
        if d.decision in [Decision.LONG, Decision.SHORT] and d.entry_price > 0:
            scanner.memory.add_decision(
                symbol=d.symbol,
                direction=d.decision.value,
                entry=d.entry_price,
                stop=d.stop_loss,
                targets=[d.target_1, d.target_2, d.target_3],
                confidence=d.confidence,
                reasoning=d.brain_reasoning,
            )

            # ثبت در دیتابیس SQLite
            try:
                db = Database()
                db.save_signal(
                    symbol=d.symbol,
                    direction=d.decision.value,
                    entry=d.entry_price,
                    stop=d.stop_loss,
                    targets=[d.target_1, d.target_2, d.target_3],
                    rr=d.risk_reward,
                    confidence=d.confidence,
                    strength=d.signal_strength,
                    long_score=d.data.get('long_score', 0) if hasattr(d, 'data') else 0,
                    short_score=d.data.get('short_score', 0) if hasattr(d, 'data') else 0,
                    rsi_1h=d.data.get('rsi_1h', 0) if hasattr(d, 'data') else 0,
                    rsi_4h=d.data.get('rsi_4h', 0) if hasattr(d, 'data') else 0,
                    reasons_pro=d.reasons_pro,
                    reasons_con=d.reasons_con,
                    reasoning=d.brain_reasoning,
                )
                # ذخیره داده مشتقات — فقط وقتی Coinalyze داده واقعی برگردانده
                # (available=False یعنی داده‌ای نیست؛ ذخیره صفرها گمراه‌کننده است)
                if hasattr(d, 'data') and d.data.get('coinalyze', {}).get('available'):
                    db.save_derivatives(d.symbol.replace('/USDT', ''), d.data['coinalyze'])
            except Exception as e:
                logger.warning(f"خطا در دیتابیس: {e}")

    # 8b. ذخیره مشتقات BTC در دیتابیس (برای داشبورد MarketPlus — مستقل از سیگنال‌ها)
    # داشبورد آخرین ردیف BTC را برای Funding/OI/Long-Short می‌خواند؛ بدون این،
    # اگر BTC سیگنال نباشد جدول derivatives خالی می‌ماند
    try:
        from coinalyze_data import CoinalyzeData
        _btc_deriv = CoinalyzeData.get_current_data('BTC')
        if _btc_deriv.get('available'):
            Database().save_derivatives('BTC', _btc_deriv)
            logger.info("مشتقات BTC در دیتابیس ذخیره شد (Supabase)")
        else:
            logger.warning("مشتقات BTC از Coinalyze در دسترس نبود")
    except Exception as e:
        logger.warning(f"ذخیره مشتقات BTC ناموفق: {e}")

    # 9. اخبار
    logger.info("گام 7: اسکن اخبار...")
    try:
        news = NewsAgent()
        news.run()
    except Exception as e:
        logger.warning(f"اخبار: {e}")

    logger.info(f"اتمام - {duration:.1f}s")
    return True


if __name__ == '__main__':
    try:
        run()
    except KeyboardInterrupt:
        logger.info("متوقف شد")
        sys.exit(0)
    except Exception as e:
        logger.error(f"خطا: {e}", exc_info=True)
        sys.exit(1)
