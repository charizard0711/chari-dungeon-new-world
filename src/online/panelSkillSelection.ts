export const PANEL_SKILL_COOLDOWN_MS = 12_000;

export const PANEL_SKILL_OPTIONS = {
  heal: { name: '回復パネル', level: 1, description: '踏んだプレイヤーのHPを回復。' },
  attack_up: { name: '攻撃アップパネル', level: 5, description: '踏んだプレイヤーの攻撃力が上がる。' },
  defense_up: { name: '防御アップパネル', level: 7, description: '踏んだプレイヤーの防御力が上がる。' },
} as const;

export type PanelSkillKind = keyof typeof PANEL_SKILL_OPTIONS;
export const PANEL_SKILL_KINDS = ['heal', 'attack_up', 'defense_up'] as const;

const choices = new Map<string, PanelSkillKind>();
const storageKey = (id: string) => `zero:panel-skill:${id}`;

function isPanelSkillKind(key: string | null): key is PanelSkillKind {
  return PANEL_SKILL_KINDS.some(kind => kind === key);
}

export function readPanelSkill(characterId?: string, level = 1, open = false): PanelSkillKind {
  if (!characterId) return 'heal';
  let kind = choices.get(characterId);
  if (!kind) {
    try {
      const stored = localStorage.getItem(storageKey(characterId));
      if (isPanelSkillKind(stored)) kind = stored;
    } catch {
      // A restricted browser can still use the selection for this session.
    }
    kind ??= 'heal';
    choices.set(characterId, kind);
  }
  return open || level >= PANEL_SKILL_OPTIONS[kind].level ? kind : 'heal';
}

export function savePanelSkill(characterId: string, level: number, kind: PanelSkillKind, open = false): boolean {
  if (!characterId || (!open && level < PANEL_SKILL_OPTIONS[kind].level)) return false;
  choices.set(characterId, kind);
  try {
    localStorage.setItem(storageKey(characterId), kind);
  } catch {
    // Keep the in-memory selection while storage is unavailable.
  }
  return true;
}
