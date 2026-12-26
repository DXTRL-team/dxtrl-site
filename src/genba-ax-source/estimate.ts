export const cases = [
  {
    name: "品質月報の内製化",
    description: "製造業の品質管理部門が、外注していた月報をChatGPTで作成。社員が集計と確認を引き受ける想定です。",
    beforeFee: 60000, afterFee: 10000, beforeTime: 2, afterTime: 6,
    rate: 3000, initial: 114000,
  },
  {
    name: "検査日報の集計",
    description: "製造現場で、複数のラインの検査記録を集計。月20日、1日60分の作業が確認を含めて15分になる想定です。",
    beforeFee: 0, afterFee: 10000, beforeTime: 20, afterTime: 5,
    rate: 3000, initial: 140000,
  },
  {
    name: "新旧の部品表の照合",
    description: "技術・設計部門で、設計変更のたびに新旧の部品表を照合。月8件、1件90分の作業が確認を含めて30分になる想定です。",
    beforeFee: 0, afterFee: 10000, beforeTime: 12, afterTime: 4,
    rate: 3000, initial: 70000,
  },
];

export const fields = ["beforeFee","afterFee","beforeTime","afterTime","rate","initial"] as const;
export type Field = typeof fields[number];
export type Values = Record<Field, string>;

export function amounts(index: number): Values {
  return Object.fromEntries(fields.map(k => [k, String(cases[index][k])])) as Values;
}

export function estimate(input: Values) {
  const values = {} as Record<Field,number>;
  for (const key of fields) {
    const raw = input[key].normalize("NFKC").trim();
    const time = key === "beforeTime" || key === "afterTime";
    const pattern = time ? /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d)?$/ : /^(?:\d+|\d{1,3}(?:,\d{3})+)$/;
    const value = Number(raw.replaceAll(",", ""));
    if (!pattern.test(raw) || value > (time ? 99999 : 99999999)) return null;
    values[key] = value;
  }
  const {beforeFee,afterFee,beforeTime,afterTime,rate,initial} = values;
  const beforeLabor = Math.round(beforeTime * rate);
  const afterLabor = Math.round(afterTime * rate);
  const before = beforeFee + beforeLabor;
  const after = afterFee + afterLabor;
  const monthly = before - after;
  return { ...values, before, after, beforeLabor, afterLabor, monthly,
    payments: beforeFee - afterFee, hours: Math.round((beforeTime - afterTime) * 10) / 10,
    annual: monthly * 12, firstYear: monthly * 12 - initial,
    months: initial === 0 ? 0 : monthly > 0 ? Math.ceil(initial / monthly) : null };
}
