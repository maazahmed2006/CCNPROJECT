"""Ordered IPv4 ACLs (Cisco-style extended ACL, simplified).

Rules are checked top to bottom; the first match decides. If no rule
matches, the packet is denied (implicit deny). An ACL that is referenced
by an interface but does not exist permits everything (like Cisco IOS).
"""

from __future__ import annotations

from dataclasses import dataclass
from ipaddress import IPv4Address, IPv4Network, ip_network

from simulator.core.topology import Acl, AclAction, AclProtocol


@dataclass(frozen=True)
class AclDecision:
    permitted: bool
    acl_name: str
    rule_index: int | None  # 1-based; None = implicit deny / missing ACL
    rule_text: str


def _match(spec: str, ip: IPv4Address) -> bool:
    spec = spec.strip().lower()
    if spec in ("", "any"):
        return True
    try:
        return ip in (ip_network(spec, strict=False) if "/" in spec else IPv4Network(f"{spec}/32"))
    except ValueError:
        return False


def rule_text(rule) -> str:
    return f"{rule.action} {rule.protocol} {rule.source} {rule.destination}" + (
        f" ({rule.description})" if rule.description else "")


def evaluate_acl(acl: Acl | None, name: str, src: IPv4Address, dst: IPv4Address, protocol: str = "icmp") -> AclDecision:
    if acl is None:
        return AclDecision(True, name, None, f"ACL '{name}' is not defined, so it permits all traffic")
    for index, rule in enumerate(acl.rules, start=1):
        if rule.protocol not in (AclProtocol.IP, protocol):
            continue
        if _match(rule.source, src) and _match(rule.destination, dst):
            return AclDecision(rule.action == AclAction.PERMIT, name, index, rule_text(rule))
    return AclDecision(False, name, None, "implicit deny (no rule matched)")
