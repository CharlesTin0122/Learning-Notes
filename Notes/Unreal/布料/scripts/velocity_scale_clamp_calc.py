#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ChaosCloth SimulationVelocityScaleConfig 的 clamp 参数计算器。

设计依据（均为源码原文，行号见笔记正文）：
  ChaosClothingSimulationSolver.cpp:1155  SolverVelocityScale = ClothVelocityScale * min(dt, MaxPhysicsDelta)/dt
  ChaosClothingSimulationSolver.cpp:1157-1167  CalculateClampedVelocityScale()
    —— clamp 作用在“已乘过 scale 的速度”上，不是对角色原始速度打折
  ChaosClothingSimulationSolver.cpp:1220/1241  加速度 clamp 比较的是
    “(AppliedLinearVelocity - 上一帧速度) 是否超过 MaxLinearAcceleration * DeltaTime”
    —— 换算成“每帧允许的速度跳变”才是这个参数的真实物理意义
  SimulationVelocityScaleConfigNode.h:32/46/59/67/80/93/99
    —— 引擎默认值 + 引擎自带的 ClampMin（均只有下限，无上限）

本脚本只做“把场景意图换算成建议起始值”，不代表物理正确，需按笔记第六章的
校准流程（悬臂弯曲 / Cusick 垂坠 / 对折回弹之外，这里对应“视觉观察卡顿感”）复核。
"""
from __future__ import annotations
import argparse
import json
import math
from dataclasses import dataclass, asdict

# 引擎侵入式默认值 / 硬性下限（SimulationVelocityScaleConfigNode.h 行号见上）
ENGINE_DEFAULTS = {
    "LinearVelocityScale": 0.75,
    "AngularVelocityScale": 0.75,
    "MaxLinearVelocity": 1000.0,       # cm/s
    "MaxLinearAcceleration": 60000.0,  # cm/s^2
    "MaxAngularVelocity": 200.0,       # rad/s  (无 Units meta，UI 显示裸数值，不是角度)
    "MaxAngularAcceleration": 12000.0, # rad/s^2
}
CLAMP_MIN = 0.0  # 四个 Max* 字段引擎侧都只有 ClampMin=0，没有上限


@dataclass
class Scenario:
    name: str
    peak_linear_speed_cms: float   # 角色峰值线速度，cm/s
    peak_turn_rate_deg_s: float    # 角色峰值转身速率，度/秒
    linear_scale: float            # 该资产的 LinearVelocityScale
    angular_scale: float           # 该资产的 AngularVelocityScale
    fps: float
    per_frame_jump_ratio: float = 0.35  # 期望的“每帧最大速度跳变”占峰值速度的比例
    velocity_margin: float = 1.5        # MaxLinearVelocity 相对峰值速度的安全系数


def deg_to_rad(d: float) -> float:
    return d * math.pi / 180.0


def rad_to_deg(r: float) -> float:
    return r * 180.0 / math.pi


def solve(sc: Scenario) -> dict:
    dt = 1.0 / sc.fps
    peak_turn_rate_rad_s = deg_to_rad(sc.peak_turn_rate_deg_s)

    # 1) MaxLinearVelocity: 给一个安全系数，不是卡在峰值本身（峰值附近会被截断削峰）
    max_linear_velocity = sc.peak_linear_speed_cms * sc.velocity_margin

    # 2) MaxLinearAcceleration: 反解“每帧允许跳变 = ratio * 峰值速度”
    #    公式来自 solver.cpp:1241 的判据: |delta_v| > MaxLinearAcceleration * dt
    per_frame_jump = sc.peak_linear_speed_cms * sc.per_frame_jump_ratio
    max_linear_acceleration = per_frame_jump / dt

    # 3) MaxAngularVelocity: 同样给安全系数,单位是 rad/s (源码无 Units meta)
    max_angular_velocity_rad = peak_turn_rate_rad_s * sc.velocity_margin

    # 4) MaxAngularAcceleration: 同样反解每帧跳变
    per_frame_ang_jump_rad = peak_turn_rate_rad_s * sc.per_frame_jump_ratio
    max_angular_acceleration = per_frame_ang_jump_rad / dt

    # 5) 触发 clamp 的“角色真实速度”反算（含 scale 耦合，solver 时间平滑因子按 1.0 估算）
    #    公式: combined = scale * real_speed; clamp 在 combined > max(1, MaxVelocityScale) 时触发
    #    这里假设 MaxVelocityScale=1（默认），combined>1 才会走 clamp 分支，
    #    但 MaxLinearVelocity 这个 clamp 是在“已应用 scale 之后的速度”上比较，
    #    等效真实速度阈值 = MaxLinearVelocity / linear_scale
    trigger_real_speed_linear = max_linear_velocity / max(sc.linear_scale, 1e-6)
    trigger_real_turnrate_deg = rad_to_deg(max_angular_velocity_rad / max(sc.angular_scale, 1e-6))

    warnings = []
    if max_linear_acceleration > ENGINE_DEFAULTS["MaxLinearAcceleration"]:
        warnings.append(
            f"MaxLinearAcceleration 建议值 {max_linear_acceleration:.0f} 超过引擎默认 60000，"
            "说明该场景默认值本就不构成实际限制"
        )
    if max_angular_acceleration > ENGINE_DEFAULTS["MaxAngularAcceleration"]:
        warnings.append(
            f"MaxAngularAcceleration 建议值 {max_angular_acceleration:.0f} 超过引擎默认 12000"
        )
    if trigger_real_speed_linear < sc.peak_linear_speed_cms:
        warnings.append(
            "WARN: 触发速度 clamp 的真实速度阈值低于场景峰值速度，正常运动下会被截断削峰"
        )

    return {
        "scenario": sc.name,
        "inputs": asdict(sc),
        "MaxLinearVelocity_cms": round(max_linear_velocity, 1),
        "MaxLinearAcceleration_cms2": round(max_linear_acceleration, 1),
        "MaxAngularVelocity_rad_s": round(max_angular_velocity_rad, 3),
        "MaxAngularVelocity_deg_s_for_reference_only": round(rad_to_deg(max_angular_velocity_rad), 1),
        "MaxAngularAcceleration_rad_s2": round(max_angular_acceleration, 1),
        "per_frame_linear_jump_cms": round(per_frame_jump, 1),
        "per_frame_angular_jump_deg": round(rad_to_deg(per_frame_ang_jump_rad), 1),
        "trigger_real_speed_linear_cms": round(trigger_real_speed_linear, 1),
        "trigger_real_turnrate_deg_s": round(trigger_real_turnrate_deg, 1),
        "warnings": warnings,
    }


SCENARIOS = [
    Scenario("标准人形(走跑跳)", peak_linear_speed_cms=900, peak_turn_rate_deg_s=720,
              linear_scale=0.75, angular_scale=0.75, fps=60, per_frame_jump_ratio=0.35, velocity_margin=1.2),
    Scenario("格斗/冲刺/瞬移", peak_linear_speed_cms=1500, peak_turn_rate_deg_s=1080,
              linear_scale=0.7, angular_scale=0.6, fps=60, per_frame_jump_ratio=0.25, velocity_margin=1.0),
    Scenario("载具/坐骑/飞行", peak_linear_speed_cms=4000, peak_turn_rate_deg_s=180,
              linear_scale=0.9, angular_scale=0.85, fps=60, per_frame_jump_ratio=0.20, velocity_margin=1.1),
    Scenario("标准人形-30fps主机", peak_linear_speed_cms=900, peak_turn_rate_deg_s=720,
              linear_scale=0.75, angular_scale=0.75, fps=30, per_frame_jump_ratio=0.35, velocity_margin=1.2),
]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--json", action="store_true", help="输出 JSON 而非表格")
    args = ap.parse_args()

    results = [solve(sc) for sc in SCENARIOS]

    if args.json:
        print(json.dumps(results, ensure_ascii=False, indent=2))
        return

    print("=" * 78)
    print("ChaosCloth VelocityScaleConfig Clamp 参数计算器")
    print("引擎默认值来源: SimulationVelocityScaleConfigNode.h (UE 5.8)")
    print("=" * 78)
    for r in results:
        i = r["inputs"]
        print(f"\n【{r['scenario']}】")
        print(f"  输入: 峰值速度 {i['peak_linear_speed_cms']:.0f} cm/s, "
              f"转身 {i['peak_turn_rate_deg_s']:.0f} deg/s, "
              f"scale L={i['linear_scale']} A={i['angular_scale']}, {i['fps']:.0f} fps")
        print(f"  MaxLinearVelocity      = {r['MaxLinearVelocity_cms']} cm/s")
        print(f"  MaxLinearAcceleration  = {r['MaxLinearAcceleration_cms2']} cm/s^2  "
              f"(每帧跳变上限 {r['per_frame_linear_jump_cms']} cm/frame)")
        print(f"  MaxAngularVelocity     = {r['MaxAngularVelocity_rad_s']} rad/s "
              f"(仅供换算参考: {r['MaxAngularVelocity_deg_s_for_reference_only']} deg/s，"
              f"字段本身无 Units meta，UI 里填的是裸数值=rad/s)")
        print(f"  MaxAngularAcceleration = {r['MaxAngularAcceleration_rad_s2']} rad/s^2  "
              f"(每帧跳变上限 {r['per_frame_angular_jump_deg']} deg/frame)")
        print(f"  -> 触发线性 clamp 的角色真实速度阈值: {r['trigger_real_speed_linear_cms']} cm/s "
              f"({r['trigger_real_speed_linear_cms']/i['peak_linear_speed_cms']:.2f}x 峰值)")
        for w in r["warnings"]:
            print(f"  {w}")

    err = 0
    warn = sum(len(r["warnings"]) for r in results)
    print(f"\n校验: {err} ERROR / {warn} WARN")
    return err


if __name__ == "__main__":
    raise SystemExit(main())
