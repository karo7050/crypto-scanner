"""
ماژول ارسال گزارش به تلگرام
Telegram Sender Module
- ارسال فایل PDF و Excel به کانال یا چت تلگرام
- ارسال پیمت خلاصه با امار و برترین سیگنال‌ها
"""
import os
import requests
import logging
from typing import Optional, Dict, List
from datetime import datetime
import config

logger = logging.getLogger(__name__)


class TelegramSender:
    """ارسال گزارش به تلگرام"""

    def __init__(self, bot_token: str = None, chat_id: str = None):
        self.bot_token = bot_token or config.TELEGRAM_BOT_TOKEN
        self.chat_id = chat_id or config.TELEGRAM_CHAT_ID
        self.api_base = f'https://api.telegram.org/bot{self.bot_token}'

    def is_configured(self) -> bool:
        """بررسی اینکه آیا تلگرام پیکربندی شده است"""
        return bool(self.bot_token and self.chat_id)

    # ----------------- ارسال پیام متنی -----------------
    def send_message(self, text: str, parse_mode: str = 'HTML') -> bool:
        """
        ارسال پیام متنی به تلگرام
        """
        if not self.is_configured():
            logger.warning("تلگرام پیکربندی نشده. TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID را تنظیم کنید.")
            return False

        try:
            # تلگرام محدودیت 4096 کاراکتر دارد
            if len(text) > 4000:
                # تقسیم به چند پیام
                chunks = self._split_text(text, 4000)
                for chunk in chunks:
                    self._send_single_message(chunk, parse_mode)
                return True
            else:
                return self._send_single_message(text, parse_mode)
        except Exception as e:
            logger.error(f"خطا در ارسال پیام تلگرام: {e}")
            return False

    def _send_single_message(self, text: str, parse_mode: str) -> bool:
        """ارسال یک پیام واحد"""
        try:
            url = f'{self.api_base}/sendMessage'
            payload = {
                'chat_id': self.chat_id,
                'text': text,
                'parse_mode': parse_mode,
                'disable_web_page_preview': True,
            }
            resp = requests.post(url, json=payload, timeout=30)
            if resp.status_code == 200:
                return True
            else:
                logger.error(f"خطای تلگرام {resp.status_code}: {resp.text[:200]}")
                return False
        except Exception as e:
            logger.error(f"خطا در ارسال: {e}")
            return False

    # ----------------- ارسال فایل -----------------
    def send_document(self, file_path: str, caption: str = '') -> bool:
        """
        ارسال فایل (PDF/Excel) به تلگرام
        """
        if not self.is_configured():
            logger.warning("تلگرام پیکربندی نشده.")
            return False

        if not os.path.exists(file_path):
            logger.error(f"فایل یافت نشد: {file_path}")
            return False

        try:
            url = f'{self.api_base}/sendDocument'
            with open(file_path, 'rb') as f:
                files = {'document': f}
                data = {
                    'chat_id': self.chat_id,
                    'caption': caption[:1024] if caption else '',  # محدودیت caption
                }
                resp = requests.post(url, files=files, data=data, timeout=120)

            if resp.status_code == 200:
                logger.info(f"فایل ارسال شد: {file_path}")
                return True
            else:
                logger.error(f"خطای ارسال فایل {resp.status_code}: {resp.text[:200]}")
                return False
        except Exception as e:
            logger.error(f"خطا در ارسال فایل: {e}")
            return False

    # ----------------- ارسال گزارش کامل اسکنر -----------------
    def send_scan_report(self, pdf_path: str, excel_path: str, signals: Dict, scan_summary: Dict) -> bool:
        """
        ارسال کامل گزارش اسکنر:
        1. پیام خلاصه با برترین سیگنال‌ها
        2. فایل PDF
        3. فایل Excel
        """
        if not self.is_configured():
            logger.warning("تلگرام پیکربندی نشده. گزارش ارسال نشد.")
            return False

        success = True

        # 1. ارسال پیام خلاصه
        summary_msg = self._build_summary_message(signals, scan_summary)
        if not self.send_message(summary_msg):
            success = False
            logger.warning("ارسال پیام خلاصه ناموفق بود")

        # 2. ارسال فایل PDF
        pdf_caption = f"گزارش PDF اسکنر کریپتو - {datetime.now().strftime('%Y-%m-%d %H:%M')} (تهران)"
        if not self.send_document(pdf_path, pdf_caption):
            success = False

        # 3. ارسال فایل Excel (اختیاری)
        if os.path.exists(excel_path):
            excel_caption = f"فایل Excel با داده‌های کامل - {datetime.now().strftime('%Y-%m-%d %H:%M')}"
            if not self.send_document(excel_path, excel_caption):
                # خطای Excel بحرانی نیست
                pass

        return success

    # ----------------- ساخت پیام خلاصه -----------------
    @staticmethod
    def _build_summary_message(signals: Dict, scan_summary: Dict) -> str:
        """ساخت پیام خلاصه با برترین سیگنال‌ها (HTML)"""
        now = datetime.now()
        msg = []
        msg.append(f"<b>📊 گزارش اسکنر کریپتو</b>")
        msg.append(f"🕐 {now.strftime('%Y-%m-%d %H:%M')} (تهران)")
        msg.append(f"━━━━━━━━━━━━━━━━━━━━")
        msg.append(f"🔢 کوین‌های اسکن شده: <b>{scan_summary.get('total_scanned', 0)}</b>")
        msg.append(f"✅ تحلیل‌های موفق: <b>{scan_summary.get('successful', 0)}</b>")
        msg.append(f"⏱ مدت زمان: <b>{round(scan_summary.get('duration_sec', 0), 1)}s</b>")
        msg.append(f"💰 حداقل مارکت کپ: <b>$100M</b>")
        msg.append("")

        # برترین لانگ‌ها
        long_signals = signals.get('long', [])
        if long_signals:
            msg.append("🟢 <b>برترین سیگنال‌های لانگ</b>")
            msg.append("━━━━━━━━━━━━━━━━━━━━")
            for i, s in enumerate(long_signals[:5], 1):
                coin = s.get('coin', {})
                setup = s.get('setup', {})
                score = s.get('long_score', 0)
                entry = TelegramSender._fmt_price(setup.get('entry_price', 0))
                stop = TelegramSender._fmt_price(setup.get('stop_loss', 0))
                target = TelegramSender._fmt_price(setup.get('target_2', 0))
                stop_pct = setup.get('stop_pct', 0)
                msg.append(
                    f"{i}. <b>{coin.get('base', '')}</b> | امتیاز: {score:.1f}\n"
                    f"   ورود: {entry} | استاپ: {stop} ({stop_pct}%)\n"
                    f"   هدف: {target} | RR: 1:2"
                )
            msg.append("")

        # برترین شورت‌ها
        short_signals = signals.get('short', [])
        if short_signals:
            msg.append("🔴 <b>برترین سیگنال‌های شورت</b>")
            msg.append("━━━━━━━━━━━━━━━━━━━━")
            for i, s in enumerate(short_signals[:5], 1):
                coin = s.get('coin', {})
                setup = s.get('setup', {})
                score = s.get('short_score', 0)
                entry = TelegramSender._fmt_price(setup.get('entry_price', 0))
                stop = TelegramSender._fmt_price(setup.get('stop_loss', 0))
                target = TelegramSender._fmt_price(setup.get('target_2', 0))
                stop_pct = setup.get('stop_pct', 0)
                msg.append(
                    f"{i}. <b>{coin.get('base', '')}</b> | امتیاز: {score:.1f}\n"
                    f"   ورود: {entry} | استاپ: {stop} ({stop_pct}%)\n"
                    f"   هدف: {target} | RR: 1:2"
                )
            msg.append("")

        msg.append("━━━━━━━━━━━━━━━━━━━━")
        msg.append("📋 جزئیات کامل در فایل PDF ضمیمه")
        msg.append("⚠ این گزارش تحلیلی است، نه توصیه سرمایه‌گذاری")

        return '\n'.join(msg)

    @staticmethod
    def _fmt_price(price) -> str:
        """فرمت‌بندی قیمت"""
        if price is None or price == 0:
            return '-'
        if price >= 1000:
            return f'{price:,.2f}'
        elif price >= 1:
            return f'{price:.4f}'
        elif price >= 0.01:
            return f'{price:.5f}'
        else:
            return f'{price:.8f}'

    @staticmethod
    def _split_text(text: str, max_length: int) -> List[str]:
        """تقسیم متن طولانی به چانک‌ها"""
        chunks = []
        lines = text.split('\n')
        current = ''
        for line in lines:
            if len(current) + len(line) + 1 > max_length:
                chunks.append(current)
                current = line
            else:
                current = current + '\n' + line if current else line
        if current:
            chunks.append(current)
        return chunks

    # ----------------- تست اتصال -----------------
    def test_connection(self) -> bool:
        """تست اتصال به تلگرام"""
        if not self.is_configured():
            return False
        try:
            url = f'{self.api_base}/getMe'
            resp = requests.get(url, timeout=10)
            if resp.status_code == 200:
                bot_info = resp.json()
                if bot_info.get('ok'):
                    bot_name = bot_info['result']['username']
                    logger.info(f"ربات تلگرام متصل: @{bot_name}")
                    # ارسال پیام تست
                    test_msg = "✅ تست اتصال موفق بود. اسکنر کریپتو آماده ارسال گزارش است."
                    return self.send_message(test_msg)
            return False
        except Exception as e:
            logger.error(f"خطا در تست اتصال: {e}")
            return False
