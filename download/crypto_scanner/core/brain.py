"""
مغز مرکزی (Central Brain)
- دریافت خروجی همه ایجنت‌ها
- استدلال و جمع‌بندی
- تشخیص تناقض
- تصمیم نهایی: LONG / SHORT / WAIT / NO_TRADE

استفاده از z-ai-web-dev-sdk برای استدلال هوشمند
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from typing import Dict, List
from core.data_models import (
    AgentReport, FinalDecision, Decision,
    BullishResult, BearishResult, RiskAssessment, BacktestResult
)
import config
import logging
import json

logger = logging.getLogger(__name__)


class CentralBrain:
    """مغز مرکزی: جمع‌بندی و تصمیم‌گیری نهایی"""

    def __init__(self):
        self.use_llm = True
        self.llm = None
        try:
            import asyncio
            from z_ai_web_dev_sdk import ZAI
            # LLM در صورت نیاز استفاده می‌شود
        except ImportError:
            self.use_llm = False
            logger.info("LLM در دسترس نیست - استفاده از منطق rule-based")

    def decide(self, coin: Dict, market_report: AgentReport,
               fundamental_report: AgentReport, bullish_report: AgentReport,
               bearish_report: AgentReport, risk_report: AgentReport,
               backtest_report: AgentReport) -> FinalDecision:
        """
        تصمیم‌گیری نهایی بر اساس همه گزارش‌ها
        """
        symbol = coin['symbol']
        decision = FinalDecision(symbol=symbol)

        try:
            # جمع‌آوری امتیازها
            market_score = market_report.score
            fund_score = fundamental_report.score
            bull_score = bullish_report.score
            bear_score = bearish_report.score
            risk_approved = risk_report.data.get('risk_assessment', {}).get('approved', False)
            risk_score = risk_report.score
            backtest_approved = backtest_report.data.get('backtest_result', {}).get('backtest_approved', False)
            backtest_wr = backtest_report.data.get('backtest_result', {}).get('win_rate', 0)

            # خلاصه تحلیل‌ها
            decision.market_scan_summary = self._summarize_market(market_report)
            decision.fundamental_summary = self._summarize_fundamental(fundamental_report)
            decision.bullish_summary = self._summarize_bullish(bullish_report)
            decision.bearish_summary = self._summarize_bearish(bearish_report)
            decision.risk_summary = self._summarize_risk(risk_report)
            decision.backtest_summary = self._summarize_backtest(backtest_report)

            # دلایل موافق و مخالف
            decision.reasons_pro = self._collect_pro_reasons([
                market_report, fundamental_report, bullish_report, bearish_report
            ])
            decision.reasons_con = self._collect_con_reasons([
                market_report, fundamental_report, bullish_report, bearish_report, risk_report
            ])

            # تصمیم‌گیری بر اساس قواعد
            decision.decision, decision.confidence = self._make_decision(
                bull_score, bear_score, risk_approved, backtest_approved,
                backtest_wr, fundamental_report, market_report
            )

            # تنظیم Entry/Stop/Targets بر اساس تصمیم
            if decision.decision == Decision.LONG:
                self._set_trade_params(decision, bullish_report, 'LONG')
            elif decision.decision == Decision.SHORT:
                self._set_trade_params(decision, bearish_report, 'SHORT')

            # قدرت سیگنال
            decision.signal_strength = self._determine_strength(
                market_score, bull_score if decision.decision == Decision.LONG else bear_score
            )

            # استدلال نهایی
            decision.brain_reasoning = self._generate_reasoning(
                decision, market_score, fund_score, bull_score, bear_score,
                risk_approved, backtest_approved
            )
            decision.final_analysis = decision.brain_reasoning

        except Exception as e:
            logger.error(f"خطا در تصمیم‌گیری {symbol}: {e}")
            decision.decision = Decision.NO_TRADE
            decision.final_analysis = f"خطا در تصمیم‌گیری: {e}"

        return decision

    def _make_decision(self, bull_score: float, bear_score: float,
                       risk_approved: bool, backtest_approved: bool,
                       backtest_wr: float, fund_report: AgentReport,
                       market_report: AgentReport) -> tuple:
        """
        منطق تصمیم‌گیری اصلی
        """
        # قاعده 1: اگر اختلاف صعودی و نزولی کم است → WAIT
        score_diff = abs(bull_score - bear_score)
        if score_diff < 10:
            return Decision.WAIT, 0.3

        # قاعده 2: اگر صعودی برتر است
        if bull_score > bear_score + 10:
            # بررسی تأییدها
            if not risk_approved:
                return Decision.NO_TRADE, 0.5
            if not backtest_approved:
                return Decision.WAIT, 0.4
            if backtest_wr < 40:
                return Decision.WAIT, 0.4

            confidence = min((bull_score / 100) * 0.7 + (backtest_wr / 100) * 0.3, 1.0)
            return Decision.LONG, confidence

        # قاعده 3: اگر نزولی برتر است
        if bear_score > bull_score + 10:
            if not risk_approved:
                return Decision.NO_TRADE, 0.5
            if not backtest_approved:
                return Decision.WAIT, 0.4
            if backtest_wr < 40:
                return Decision.WAIT, 0.4

            confidence = min((bear_score / 100) * 0.7 + (backtest_wr / 100) * 0.3, 1.0)
            return Decision.SHORT, confidence

        # قاعده 4: پیش‌فرض
        return Decision.WAIT, 0.3

    def _set_trade_params(self, decision: FinalDecision, report: AgentReport, direction: str):
        """تنظیم پارامترهای معامله"""
        result_key = 'bullish_result' if direction == 'LONG' else 'bearish_result'
        result_data = report.data.get(result_key, {})
        setup_data = report.data.get('setup', {})

        decision.entry_price = result_data.get('entry_price', 0)
        decision.stop_loss = result_data.get('stop_loss', 0)
        targets = result_data.get('targets', [])
        decision.target_1 = targets[0] if len(targets) > 0 else 0
        decision.target_2 = targets[1] if len(targets) > 1 else 0
        decision.target_3 = targets[2] if len(targets) > 2 else 0
        decision.risk_reward = result_data.get('risk_reward', 0)

    def _determine_strength(self, market_score: float, direction_score: float) -> str:
        """تعیین قدرت سیگنال"""
        combined = (market_score + direction_score) / 2
        if combined >= 70:
            return "قوی"
        elif combined >= 50:
            return "متوسط"
        elif combined >= 30:
            return "ضعیف"
        else:
            return "خنثی"

    def _summarize_market(self, report: AgentReport) -> str:
        scan = report.data.get('scan_result', {})
        reasons = scan.get('reasons', [])
        return f"امتیاز: {report.score:.0f}/100 | {' | '.join(reasons[:3])}"

    def _summarize_fundamental(self, report: AgentReport) -> str:
        fund = report.data.get('fundamental_result', {})
        news_count = fund.get('news_count', 0)
        sentiment = fund.get('news_sentiment', 0)
        events = fund.get('events_impact', 'low')
        return f"امتیاز: {report.score:.0f}/100 | اخبار: {news_count} | Sentiment: {sentiment:.2f} | رویداد: {events}"

    def _summarize_bullish(self, report: AgentReport) -> str:
        bull = report.data.get('bullish_result', {})
        confs = bull.get('confirmations', [])
        rr = bull.get('risk_reward', 0)
        return f"امتیاز: {report.score:.0f}/100 | تأییدها: {len(confs)} | RR: 1:{rr:.1f}"

    def _summarize_bearish(self, report: AgentReport) -> str:
        bear = report.data.get('bearish_result', {})
        confs = bear.get('confirmations', [])
        rr = bear.get('risk_reward', 0)
        return f"امتیاز: {report.score:.0f}/100 | تأییدها: {len(confs)} | RR: 1:{rr:.1f}"

    def _summarize_risk(self, report: AgentReport) -> str:
        risk = report.data.get('risk_assessment', {})
        approved = risk.get('approved', False)
        rr = risk.get('risk_reward', 0)
        stop = risk.get('stop_distance_pct', 0)
        status = "✅ تأیید" if approved else "❌ رد"
        return f"{status} | RR: 1:{rr:.1f} | استاپ: {stop:.1f}%"

    def _summarize_backtest(self, report: AgentReport) -> str:
        bt = report.data.get('backtest_result', {})
        wr = bt.get('win_rate', 0)
        pf = bt.get('profit_factor', 0)
        approved = bt.get('backtest_approved', False)
        status = "✅" if approved else "❌"
        return f"{status} Win Rate: {wr:.1f}% | PF: {pf:.2f}"

    def _collect_pro_reasons(self, reports: List[AgentReport]) -> List[str]:
        all_pros = []
        for r in reports:
            all_pros.extend(r.reasons_pro[:3])  # 3 دلیل از هر ایجنت
        return all_pros[:10]  # حداکثر 10

    def _collect_con_reasons(self, reports: List[AgentReport]) -> List[str]:
        all_cons = []
        for r in reports:
            all_cons.extend(r.reasons_con[:3])
        return all_cons[:10]

    def _generate_reasoning(self, decision: FinalDecision, market_score: float,
                           fund_score: float, bull_score: float, bear_score: float,
                           risk_approved: bool, backtest_approved: bool) -> str:
        """تولید استدلال نهایی"""
        parts = []

        parts.append(f"تحلیل بازار: {market_score:.0f}/100")
        parts.append(f"تحلیل بنیادی: {fund_score:.0f}/100")
        parts.append(f"تحلیل صعودی: {bull_score:.0f}/100")
        parts.append(f"تحلیل نزولی: {bear_score:.0f}/100")
        parts.append(f"مدیریت ریسک: {'تأیید' if risk_approved else 'رد'}")
        parts.append(f"بک‌تست: {'تأیید' if backtest_approved else 'رد'}")

        if decision.decision == Decision.LONG:
            parts.append(f"\n📌 تصمیم: LONG با اعتماد {decision.confidence:.0%}")
            parts.append("دلیل: تحلیل صعودی برتر از نزولی، ریسک تأیید شده")
        elif decision.decision == Decision.SHORT:
            parts.append(f"\n📌 تصمیم: SHORT با اعتماد {decision.confidence:.0%}")
            parts.append("دلیل: تحلیل نزولی برتر از صعودی، ریسک تأیید شده")
        elif decision.decision == Decision.WAIT:
            parts.append(f"\n📌 تصمیم: WAIT")
            parts.append("دلیل: تأییدهای کافی وجود ندارد، صبر کنید")
        else:
            parts.append(f"\n📌 تصمیم: NO TRADE")
            parts.append("دلیل: ریسک بالا یا بک‌تست ضعیف")

        return " | ".join(parts)
