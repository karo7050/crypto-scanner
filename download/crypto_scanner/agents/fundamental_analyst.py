"""
Agent 2: تحلیلگر بنیادی (Fundamental Analyst)
- اخبار و رویدادها
- تحلیل sentiment
- تقویم اقتصادی
- سلامت پروژه
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from typing import Dict
from news_analyzer import NewsAnalyzer
from events_calendar import EconomicEventsCalendar
from core.data_models import FundamentalResult, AgentReport
import config
import logging

logger = logging.getLogger(__name__)


class FundamentalAnalystAgent:
    """Agent 2: تحلیلگر بنیادی"""

    def __init__(self):
        self.calendar = EconomicEventsCalendar()
        # کش اخبار یک بار fetch می‌شود
        NewsAnalyzer.fetch_all_news(max_per_source=30)

    def analyze(self, coin: Dict) -> AgentReport:
        """
        تحلیل بنیادی یک ارز
        """
        symbol = coin['symbol']
        base = coin['base']
        name = coin.get('name', base)

        report = AgentReport(
            agent_name="Fundamental Analyst",
            coin_symbol=symbol,
            timestamp=config.tehran_now_str(),
        )

        result = FundamentalResult(symbol=symbol)

        try:
            # 1. تحلیل اخبار
            news_data = NewsAnalyzer.get_news_for_coin(base, name)
            if news_data:
                result.news_sentiment = news_data.get('sentiment_score', 0) / 100
                result.news_count = news_data.get('total_news', 0)
                result.positive_news = news_data.get('positive_count', 0)
                result.negative_news = news_data.get('negative_count', 0)

                if result.positive_news > result.negative_news:
                    result.key_factors.append(f"اخبار مثبت غالب ({result.positive_news} مثبت vs {result.negative_news} منفی)")
                    report.reasons_pro.append(f"اخبار مثبت: {result.positive_news} مورد")
                elif result.negative_news > result.positive_news:
                    result.key_factors.append(f"اخبار منفی غالب ({result.negative_news} منفی vs {result.positive_news} مثبت)")
                    report.reasons_con.append(f"اخبار منفی: {result.negative_news} مورد")

                report.data['news'] = news_data

            # 2. رویدادهای اقتصادی
            events = self.calendar.get_upcoming_events(hours_ahead=24)
            guidance = self.calendar.get_event_guidance(events)

            result.events_impact = guidance.get('risk_level', 'low')
            if guidance.get('has_events'):
                nearest = guidance.get('nearest_event', {})
                result.warnings.append(f"رویداد پیش‌رو: {nearest.get('name', '')} - ریسک: {result.events_impact}")
                if result.events_impact in ['critical', 'high']:
                    report.reasons_con.append(f"رویداد پرریسک پیش‌رو: {nearest.get('name', '')}")

            report.data['events'] = guidance

            # 3. اطلاعات بازار
            market_cap = coin.get('market_cap', 0)
            volume_24h = coin.get('total_volume', 0)
            price_change = coin.get('price_change_24h', 0)

            if market_cap > 1_000_000_000:
                result.key_factors.append("مارکت کپ بالا (>$1B) - پروژه بزرگ و معتبر")
                result.project_health = "good"
            elif market_cap > 100_000_000:
                result.key_factors.append("مارکت کپ متوسط ($100M-$1B)")
                result.project_health = "moderate"

            if volume_24h > market_cap * 0.1:
                result.key_factors.append("حجم بالا نسبت به مارکت کپ - علاقه فعال")
                result.ecosystem_score += 20

            if price_change < -10:
                result.warnings.append(f"افت 24h شدید: {price_change:.1f}%")
            elif price_change > 10:
                result.key_factors.append(f"رشد 24h قوی: {price_change:.1f}%")

            # 4. محاسبه امتیاز بنیادی
            result.fundamental_score = self._calculate_score(result)
            report.score = result.fundamental_score
            report.confidence = min(result.fundamental_score / 100, 1.0)
            report.data['fundamental_result'] = result.__dict__
            report.recommendation = "FUNDAMENTAL_ANALYSIS_COMPLETE"

        except Exception as e:
            logger.error(f"خطا در تحلیل بنیادی {symbol}: {e}")
            report.errors.append(str(e))

        return report

    def _calculate_score(self, result: FundamentalResult) -> float:
        """محاسبه امتیاز بنیادی 0-100"""
        score = 50  # پایه

        # اخبار (40%)
        if result.news_count > 0:
            sentiment_contribution = result.news_sentiment * 20
            score += sentiment_contribution

        # رویدادها (20%)
        if result.events_impact == 'critical':
            score -= 15
        elif result.events_impact == 'high':
            score -= 10
        elif result.events_impact == 'low':
            score += 5

        # مارکت کپ (20%)
        if result.project_health == 'good':
            score += 10
        elif result.project_health == 'moderate':
            score += 5

        # اکوسیستم (20%)
        score += result.ecosystem_score

        return max(0, min(100, score))
