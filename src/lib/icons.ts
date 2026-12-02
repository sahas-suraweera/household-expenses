const ICONS: [RegExp, string][] = [
  [/salary|wage/i, "💼"],
  [/business|side/i, "🧾"],
  [/rent received/i, "🏘️"],
  [/interest|invest/i, "📈"],
  [/gift/i, "🎁"],
  [/^rent$/i, "🏠"],
  [/electric/i, "💡"],
  [/water/i, "🚰"],
  [/gas/i, "🔥"],
  [/phone|internet/i, "📶"],
  [/grocer/i, "🛒"],
  [/food|restaurant|outside/i, "🍛"],
  [/transport|fuel|bus|taxi/i, "🚌"],
  [/medic|health|doctor/i, "💊"],
  [/educat|school|class/i, "📚"],
  [/household/i, "🧺"],
  [/cloth/i, "👕"],
  [/insur/i, "🛡️"],
  [/loan|emi/i, "🏦"],
  [/personal/i, "🙋"],
  [/donat|relig|temple/i, "🪔"],
  [/saving/i, "🐖"],
  [/transfer/i, "⇄"],
];

export function catIcon(name?: string | null) {
  if (!name) return "•";
  return ICONS.find(([re]) => re.test(name))?.[1] ?? "🏷️";
}
