import type {
  PlanDiffEntry,
  PlanNode,
  PlanPatchOp,
  PlanStageKind,
  PlanStageStatus,
  PlanStep,
} from '../types/gsc';

/**
 * V3.1 Hierarchical Plan Graph helpers:
 * - Max 3 phases, 1-12 stages, depth <= 2 (phase -> stage, steps are plain text <= 8)
 * - Natural language PATCH parsing (stage comment & card-level "还有想添加的？")
 * - Node-level + field-level Diff computation
 * - Deterministic state hash for checkpoints & idempotent opHash
 */

export function computeStateHash(input: unknown): string {
  const str = typeof input === 'string' ? input : JSON.stringify(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function mapLegacyStepStatus(status: PlanStep['status']): PlanStageStatus {
  if (status === 'done') return 'done';
  if (status === 'active') return 'awaiting_user';
  if (status === 'undone') return 'failed';
  return 'pending';
}

export function inferStageKindFromText(text: string): PlanStageKind {
  if (/(确认|裁决|写入|发布|删除|confirm|onboarding)/i.test(text)) return 'confirm';
  if (/(对比|融合|分析|分类|冲突|检视|synthesize)/i.test(text)) return 'synthesize';
  if (/(草拟|撰写|组装|简报|护照|compose)/i.test(text)) return 'compose';
  return 'collect';
}

export function upgradeLegacyStepsToPlanNodes(
  steps: PlanStep[] = [],
  existingNodes?: PlanNode[]
): PlanNode[] {
  if (existingNodes && existingNodes.length > 0) {
    return existingNodes;
  }
  if (steps.length === 0) return [];

  return steps.slice(0, 12).map((step, idx) => {
    const kind = inferStageKindFromText(`${step.title} ${step.detail}`);
    const phase =
      idx === 0
        ? 'Phase 1 · 上下文检索'
        : kind === 'confirm' || idx === steps.length - 1
        ? 'Phase 3 · 审阅与裁决'
        : 'Phase 2 · 分析与组装';

    const assumption =
      kind === 'collect'
        ? '假设当前已勾选的 Cluster 材料即代表本轮完整检索边界。'
        : kind === 'synthesize'
        ? '假设多份材料之间的指标可直接对齐比较，暂不强制跨区二次抽样。'
        : kind === 'compose'
        ? '假设仅引用已确认事实与当前会话内审阅结果即可生成交付摘要。'
        : '假设写入或状态变更前必须经人工逐项核对，不静默覆盖既有条目。';

    const acceptance =
      kind === 'collect'
        ? '返回可溯源引用列表且无越权读取未勾选域。'
        : kind === 'synthesize'
        ? '明确标出共识项与分歧出处，不折中抹平反方证据。'
        : kind === 'compose'
        ? '产出结构化草稿或交互界面，并支持原地编辑修改。'
        : '呈现写入前后字段 Diff，由用户勾选并点击确认后才落库。';

    return {
      id: step.id,
      phase,
      kind,
      name: step.title.slice(0, 24),
      steps: [step.detail],
      assumption,
      acceptance,
      acceptanceChecked: step.status === 'done',
      status: mapLegacyStepStatus(step.status),
      reversible: kind !== 'confirm',
    };
  });
}

/**
 * Normalizes phase ordering while enforcing <= 3 distinct phases and 1-12 stages.
 */
export function enforcePlanGraphConstraints(nodes: PlanNode[]): PlanNode[] {
  const limited = nodes.slice(0, 12);
  const seenPhases: string[] = [];
  return limited.map((n) => {
    let phase = n.phase.trim() || 'Phase 1 · 准备与收集';
    if (!seenPhases.includes(phase)) {
      if (seenPhases.length < 3) {
        seenPhases.push(phase);
      } else {
        phase = seenPhases[seenPhases.length - 1];
      }
    }
    return {
      ...n,
      phase,
      name: n.name.trim().slice(0, 28) || '未命名阶段',
      steps: (n.steps ?? []).slice(0, 8).map((s) => s.slice(0, 120)),
    };
  });
}

/**
 * Parses natural-language stage comments or card-level "还有想添加的？" input
 * into deterministic PlanPatchOp items.
 */
export function parseNaturalLanguagePatch(
  rawText: string,
  nodes: PlanNode[],
  targetStageId?: string
): PlanPatchOp[] {
  const clean = rawText.trim();
  if (!clean) return [];

  const targetNode = targetStageId
    ? nodes.find((n) => n.id === targetStageId)
    : nodes.find((n) => /第二|第2|stage\s*2/i.test(clean)) ??
      nodes.find((n) => /onboarding|确认|最后/i.test(clean) && n.kind === 'confirm') ??
      nodes[Math.min(1, Math.max(0, nodes.length - 1))];

  const ops: PlanPatchOp[] = [];
  const baseStamp = clean.toLowerCase();

  // Case 1: Remove / skip stage
  if (/(删除|去掉|移除|不需要|跳过此步|跳过这步|remove|skip)/i.test(clean) && targetNode) {
    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_rm`,
      op: 'remove_stage',
      targetStageId: targetNode.id,
      phase: targetNode.phase,
      sourceComment: clean,
      summary: `移除阶段「${targetNode.name}」`,
      requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
    return ops;
  }

  // Case 2: Reorder / move stage
  if (/(提前|上移|放到前面|先.*再|后移|下移|move)/i.test(clean) && targetNode) {
    const dir = /(后移|下移|延后)/i.test(clean) ? 'down' : 'up';
    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_mv`,
      op: 'move_stage',
      targetStageId: targetNode.id,
      phase: targetNode.phase,
      moveDirection: dir,
      sourceComment: clean,
      summary: `将阶段「${targetNode.name}」${dir === 'up' ? '前移优先级' : '后移顺序'}`,
      requiresProposal: targetNode.status === 'done',
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
    if (/(不该|改为|先按|分类|拆分)/.test(clean)) {
      const opUpd: Omit<PlanPatchOp, 'opHash'> = {
        id: `op_${Date.now().toString(36)}_upd`,
        op: 'update_stage',
        targetStageId: targetNode.id,
        phase: targetNode.phase,
        name: clean.includes('分类') ? '先按主题聚类分类' : `${targetNode.name}（已修订）`,
        assumption: `根据反馈修订假设：${clean.slice(0, 80)}`,
        steps: [...(targetNode.steps ?? []).slice(0, 6), `修订执行要点：${clean.slice(0, 72)}`],
        sourceComment: clean,
        summary: `更新「${targetNode.name}」的假设与执行策略`,
        requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
      };
      ops.push({ ...opUpd, opHash: computeStateHash({ ...opUpd, baseStamp }) });
    }
    return ops;
  }

  // Case 3: Pure add stage ("还有想添加的？" or "补充/新增/加一个")
  if (!targetStageId || /(增加|添加|新增|补充一个|加一步|加一阶段|plus|add)/i.test(clean)) {
    // If targeted specifically inside a node and asking to update assumption/acceptance rather than add stage
    if (targetStageId && !/(增加|添加|新增|加一步|加一阶段|add stage)/i.test(clean) && targetNode) {
      const isAssumption = /(假设|前提|不该|应该|先|分类|假设不对)/.test(clean);
      const isAcceptance = /(验收|标准|完成|条件|检查)/.test(clean);
      const op: Omit<PlanPatchOp, 'opHash'> = {
        id: `op_${Date.now().toString(36)}_upd`,
        op: 'update_stage',
        targetStageId: targetNode.id,
        phase: targetNode.phase,
        name: clean.includes('分类')
          ? '先按主题分类再分析'
          : clean.length <= 16 && !isAssumption && !isAcceptance
          ? clean
          : undefined,
        assumption: isAssumption ? `已按审阅意见修正：${clean.slice(0, 96)}` : undefined,
        acceptance: isAcceptance ? clean.slice(0, 96) : undefined,
        steps:
          !isAssumption && !isAcceptance
            ? [...(targetNode.steps ?? []).slice(0, 6), clean.slice(0, 96)]
            : undefined,
        sourceComment: clean,
        summary: `修订阶段「${targetNode.name}」`,
        requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
      };
      ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
      return ops;
    }

    const inferredKind = inferStageKindFromText(clean);
    const lastPhase =
      inferredKind === 'confirm'
        ? nodes[nodes.length - 1]?.phase ?? 'Phase 3 · 审阅与裁决'
        : nodes[Math.min(1, Math.max(0, nodes.length - 1))]?.phase ?? 'Phase 2 · 分析与组装';
    const shortName = clean
      .replace(/^(请|帮我|再|额外)?(增加|添加|新增|补充|加上)(一个|一条|一步)?/g, '')
      .trim()
      .slice(0, 18) || '补充审阅核验阶段';

    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_add`,
      op: 'add_stage',
      phase: lastPhase,
      kind: inferredKind,
      name: shortName,
      assumption: `响应补充需求「${clean.slice(0, 60)}」，假定在当前上下文边界内执行。`,
      acceptance: '完成该新增环节并向对话流汇报结构化结果。',
      steps: [clean.slice(0, 110)],
      sourceComment: clean,
      summary: `新增阶段「${shortName}」`,
      requiresProposal: false, // Pure additions apply directly without touching confirmed facts (§5.3)
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
    return ops;
  }

  // Case 4: Targeted stage update from in-node comment box
  if (targetNode) {
    const op: Omit<PlanPatchOp, 'opHash'> = {
      id: `op_${Date.now().toString(36)}_upd`,
      op: 'update_stage',
      targetStageId: targetNode.id,
      phase: targetNode.phase,
      assumption: `审阅修订：${clean.slice(0, 96)}`,
      steps: [...(targetNode.steps ?? []).slice(0, 6), `人工补充要求：${clean.slice(0, 90)}`],
      sourceComment: clean,
      summary: `更新阶段「${targetNode.name}」假设与执行细则`,
      requiresProposal: targetNode.status === 'done' || targetNode.status === 'awaiting_user',
    };
    ops.push({ ...op, opHash: computeStateHash({ ...op, baseStamp }) });
  }

  return ops;
}

export function computePlanDiffPreview(
  nodes: PlanNode[],
  ops: PlanPatchOp[]
): PlanDiffEntry[] {
  return ops.map((op) => {
    const existing = op.targetStageId
      ? nodes.find((n) => n.id === op.targetStageId)
      : undefined;

    if (op.op === 'add_stage') {
      return {
        opId: op.id,
        op: op.op,
        stageName: op.name ?? '新增阶段',
        phase: op.phase ?? 'Phase 2 · 分析与组装',
        fieldChanges: [
          { field: '阶段名称', after: op.name ?? '新增阶段' },
          ...(op.assumption ? [{ field: '前置假设', after: op.assumption }] : []),
          ...(op.acceptance ? [{ field: '验收标准', after: op.acceptance }] : []),
        ],
        requiresProposal: Boolean(op.requiresProposal),
        applied: false,
      };
    }

    if (op.op === 'remove_stage' && existing) {
      return {
        opId: op.id,
        op: op.op,
        stageId: existing.id,
        stageName: existing.name,
        phase: existing.phase,
        fieldChanges: [
          { field: '阶段移除', before: `${existing.name}（${existing.status}）` },
        ],
        requiresProposal: Boolean(op.requiresProposal),
        applied: false,
      };
    }

    if (op.op === 'move_stage' && existing) {
      const idx = nodes.findIndex((n) => n.id === existing.id);
      const targetIdx =
        op.moveDirection === 'up'
          ? Math.max(0, idx - 1)
          : Math.min(nodes.length - 1, idx + 1);
      return {
        opId: op.id,
        op: op.op,
        stageId: existing.id,
        stageName: existing.name,
        phase: existing.phase,
        fieldChanges: [
          {
            field: '执行次序',
            before: `第 ${idx + 1} 步`,
            after: `调整至第 ${targetIdx + 1} 步`,
          },
        ],
        requiresProposal: Boolean(op.requiresProposal),
        applied: false,
      };
    }

    const fieldChanges: PlanDiffEntry['fieldChanges'] = [];
    if (existing) {
      if (op.name && op.name !== existing.name) {
        fieldChanges.push({ field: '阶段名称', before: existing.name, after: op.name });
      }
      if (op.assumption && op.assumption !== existing.assumption) {
        fieldChanges.push({
          field: '前置假设',
          before: existing.assumption ?? '（无显式假设）',
          after: op.assumption,
        });
      }
      if (op.acceptance && op.acceptance !== existing.acceptance) {
        fieldChanges.push({
          field: '验收标准',
          before: existing.acceptance ?? '（无）',
          after: op.acceptance,
        });
      }
      if (op.steps && op.steps.length > 0) {
        const lastNew = op.steps[op.steps.length - 1];
        if (!existing.steps.includes(lastNew)) {
          fieldChanges.push({ field: '新增执行要点', after: lastNew });
        }
      }
    }

    return {
      opId: op.id,
      op: op.op,
      stageId: existing?.id,
      stageName: existing?.name ?? op.name ?? '阶段更新',
      phase: existing?.phase ?? op.phase ?? 'Phase 2',
      fieldChanges:
        fieldChanges.length > 0
          ? fieldChanges
          : [{ field: '审阅批注', after: op.sourceComment ?? op.summary }],
      requiresProposal: Boolean(op.requiresProposal),
      applied: false,
    };
  });
}

export function applyPatchOpsToNodes(
  nodes: PlanNode[],
  ops: PlanPatchOp[],
  actorName: string,
  nowIso: string
): PlanNode[] {
  let next = [...nodes];

  for (const op of ops) {
    if (op.op === 'add_stage') {
      const newStage: PlanNode = {
        id: `ps_${computeStateHash(op.opHash).slice(0, 6)}`,
        phase: op.phase ?? next[next.length - 1]?.phase ?? 'Phase 2 · 分析与组装',
        kind: op.kind ?? 'synthesize',
        name: op.name ?? '新增阶段',
        steps: op.steps ?? ['按补充需求执行梳理'],
        assumption: op.assumption,
        acceptance: op.acceptance,
        acceptanceChecked: false,
        status: 'pending',
        reversible: (op.kind ?? 'synthesize') !== 'confirm',
        updatedBy: actorName,
        updatedAt: nowIso,
      };
      // Insert before final confirm stage if adding non-confirm stage, else append
      const confirmIdx = next.findIndex((n) => n.kind === 'confirm' && n.status === 'pending');
      if (newStage.kind !== 'confirm' && confirmIdx !== -1) {
        next.splice(confirmIdx, 0, newStage);
      } else {
        next.push(newStage);
      }
    } else if (op.op === 'remove_stage' && op.targetStageId) {
      next = next.filter((n) => n.id !== op.targetStageId);
    } else if (op.op === 'move_stage' && op.targetStageId) {
      const idx = next.findIndex((n) => n.id === op.targetStageId);
      if (idx !== -1) {
        const targetIdx =
          op.moveDirection === 'up'
            ? Math.max(0, idx - 1)
            : Math.min(next.length - 1, idx + 1);
        if (targetIdx !== idx) {
          const [item] = next.splice(idx, 1);
          next.splice(targetIdx, 0, { ...item, updatedBy: actorName, updatedAt: nowIso });
        }
      }
    } else if (op.op === 'update_stage' && op.targetStageId) {
      next = next.map((n) => {
        if (n.id !== op.targetStageId) return n;
        return {
          ...n,
          name: op.name ?? n.name,
          assumption: op.assumption ?? n.assumption,
          acceptance: op.acceptance ?? n.acceptance,
          steps: op.steps ?? n.steps,
          updatedBy: actorName,
          updatedAt: nowIso,
        };
      });
    }
  }

  return enforcePlanGraphConstraints(next);
}
