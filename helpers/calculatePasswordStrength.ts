import { supabase } from '@/app/supabase';
import { EncryptionService } from '@/services/encryptionService';

// 🔹 Tipos
export type StrengthLevel = "Very Weak" | "Weak" | "Medium" | "Strong" | "Very Strong";

export interface VaultEntry {
  id: string;
  user_id: string;
  encrypted_password: string;
  strength?: StrengthLevel;
  strength_score?: number;
}

export interface UserSecuritySummary {
  securityStatus: number;
  totalVaults: number;
  weakCount: number;
  reusedCount: number;
  attentionCount: number;
  levelCount: Record<StrengthLevel, number>;
  vaults: VaultEntry[];
}

const safeDecryptForAudit = (encryptedPassword: string): string => {
  if (!encryptedPassword) return '';
  try {
    if (!EncryptionService.isMasterKeySet()) {
      EncryptionService.setTempMasterKey();
    }
    return EncryptionService.decryptPassword(encryptedPassword);
  } catch {
    return encryptedPassword;
  }
};

// 🔹 Función avanzada para calcular fuerza de contraseña
export function calculatePasswordStrength(password: string): { level: StrengthLevel; score: number } {
  let score = 0;

  // 🔹 Longitud
  if (password.length >= 8) score += 20;
  if (password.length >= 12) score += 10;
  if (password.length >= 16) score += 10;

  // 🔹 Caracteres
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  if (hasLower) score += 10;
  if (hasUpper) score += 10;
  if (hasNumber) score += 20;
  if (hasSpecial) score += 30;

  // 🔹 Penalizaciones o bonuses adicionales
  if (password.length < 6) score = Math.min(score, 20); // Muy corto, limitar score
  if (password.length >= 20 && hasUpper && hasLower && hasNumber && hasSpecial) score += 10; // Bonus extremo

  // Limitar score máximo a 100
  score = Math.min(score, 100);

  // 🔹 Determinar nivel
  let level: StrengthLevel = "Very Weak";
  if (score < 30) level = "Very Weak";
  else if (score < 50) level = "Weak";
  else if (score < 70) level = "Medium";
  else if (score < 90) level = "Strong";
  else level = "Very Strong";

  return { level, score };
}

// 🔹 Función principal: calcular security status y métricas de salud
export async function getUserSecurityStatus(userId: string): Promise<UserSecuritySummary> {
  const emptyLevelCount: Record<StrengthLevel, number> = {
    "Very Weak": 0,
    "Weak": 0,
    "Medium": 0,
    "Strong": 0,
    "Very Strong": 0,
  };

  // 1️⃣ Obtener todas las vaults del usuario
  const { data, error } = await supabase
    .from('vault_entries')
    .select('*')
    .eq('user_id', userId);

  if (error) throw error;
  const vaults = (data || []) as VaultEntry[];

  if (vaults.length === 0) {
    return {
      securityStatus: 0,
      totalVaults: 0,
      weakCount: 0,
      reusedCount: 0,
      attentionCount: 0,
      levelCount: emptyLevelCount,
      vaults: [],
    };
  }

  const updatedVaults: VaultEntry[] = [];
  const decryptedPasswords = new Map<string, string>();
  const passwordFrequency = new Map<string, number>();
  let totalScore = 0;

  for (const vault of vaults) {
    const plainPassword = safeDecryptForAudit(vault.encrypted_password);
    decryptedPasswords.set(vault.id, plainPassword);
    if (plainPassword) {
      passwordFrequency.set(plainPassword, (passwordFrequency.get(plainPassword) || 0) + 1);
    }

    // 2️⃣ Si no tiene fuerza calculada, calcularla
    let strength = vault.strength;
    let score = vault.strength_score;

    if (!strength || score === undefined || score === null) {
      const result = calculatePasswordStrength(plainPassword || vault.encrypted_password);
      strength = result.level;
      score = result.score;

      // 3️⃣ Actualizar en DB
      await supabase
        .from('vault_entries')
        .update({ strength, strength_score: score })
        .eq('id', vault.id);

      updatedVaults.push({ ...vault, strength, strength_score: score });
    } else {
      updatedVaults.push(vault);
    }

    totalScore += score || 0;
  }

  // 4️⃣ Calcular Security Status promedio
  const securityStatus = Math.round(totalScore / vaults.length);

  // 5️⃣ Contar por nivel, débiles, repetidas y llaves que necesitan atención
  const levelCount: Record<StrengthLevel, number> = { ...emptyLevelCount };
  const attentionIds = new Set<string>();
  let weakCount = 0;
  let reusedCount = 0;

  updatedVaults.forEach((v) => {
    if (v.strength && levelCount[v.strength] !== undefined) {
      levelCount[v.strength]++;
    }

    const isWeak =
      v.strength === "Very Weak" ||
      v.strength === "Weak" ||
      (v.strength_score !== undefined && v.strength_score < 50);

    if (isWeak) {
      weakCount++;
      attentionIds.add(v.id);
    }

    const plain = decryptedPasswords.get(v.id) || '';
    if (plain && (passwordFrequency.get(plain) || 0) > 1) {
      reusedCount++;
      attentionIds.add(v.id);
    }
  });

  return {
    securityStatus,
    totalVaults: updatedVaults.length,
    weakCount,
    reusedCount,
    attentionCount: attentionIds.size,
    levelCount,
    vaults: updatedVaults,
  };
}
