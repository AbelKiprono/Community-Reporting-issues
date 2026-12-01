"""
Safety overrides for urgency classification.

These rules run AFTER the ML classifier makes a prediction. If the text
contains life-critical patterns, the rule-based verdict overrides the
ML verdict. This prevents catastrophic false-negatives (e.g., a "live wire"
report being classified as "routine maintenance").

Patterns are documented in the thesis as "safety-critical overrides."
"""

import re

# ─── Emergency overrides — bypass ML entirely ─────────────────────────
EMERGENCY_PATTERNS = [
    # Direct life danger
    r"\b(died|death|dead|killed|killing|fatal|life[- ]threatening|life[- ]endangering)\b",
    r"\b(drowning|drowned|drown|suffocat|electrocut|shock(ed|ing)?)\b",
    r"\b(attack(ed|ing)?|stab(bed|bing)?|shot|shooting|murder(ed)?)\b",

    # Immediate hazards
    r"\b(live wire|exposed (cable|wire|conductor)|sparking (cable|wire|transformer))\b",
    r"\b(fire|burning|explosion|explode|blast)\b",
    r"\b(collapse[ds]?|collapsing|structural failure)\b",
    r"\b(flood(ed|ing)? (the )?(house|school|hospital|market)|swept away)\b",

    # Risk to children
    r"\b(child(ren)? (hit|struck|attack|electrocut|drown|die|dying|killed))\b",
    r"\b(kids? (hit|struck|attack|electrocut|drown|die|dying|killed))\b",

    # Explicit urgent phrasing
    r"\b(emergency|act immediately|act now|urgent emergency)\b",
    r"\b(someone (could|will|may|might) (die|be killed|be hurt|be electrocuted))\b",
]

# ─── Urgent (non-life) overrides — bump routine → urgent ──────────────
URGENT_PATTERNS = [
    r"\b(injur(ed|y|ies)|hurt|wounded)\b",
    r"\b(dangerous(ly)?|severe(ly)?|serious(ly)?)\b",
    r"\b(accident(s)?|crash(ed)?|collision)\b",
    r"\b(weeks?|months?) (without|now|old|since)\b",
    r"\b(worse|deteriorating|getting worse|spreading)\b",
    r"\b(swerving|cars? (are|being) damage[ds]?)\b",
]


def classify_urgency_safety_override(text: str, ml_prediction: str) -> tuple[str, bool]:
    """
    Returns (final_urgency, was_overridden).

    If emergency patterns match → override to emergency.
    Else if urgent patterns match and ML said 'routine' → override to urgent.
    Else → keep ML prediction.
    """
    if not text:
        return ml_prediction, False

    lower = text.lower()

    # Emergency check first
    for pattern in EMERGENCY_PATTERNS:
        if re.search(pattern, lower):
            return "immediate danger or emergency", True

    # Bump routine → urgent if the text has urgency signals
    if ml_prediction == "routine maintenance":
        for pattern in URGENT_PATTERNS:
            if re.search(pattern, lower):
                return "urgent but not life-threatening", True

    return ml_prediction, False