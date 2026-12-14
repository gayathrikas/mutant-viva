export const SAMPLES = [
  {
    name: 'Campus fines',
    code: `function lateFee(days) {
  if (days <= 0) return 0;
  if (days <= 7) return days * 10;
  return 70 + (days - 7) * 25;
}

function canSitExam(attended, total, medical) {
  const percent = (attended / total) * 100;
  if (percent >= 75) return "eligible";
  if (percent >= 65 && medical) return "condoned";
  return "barred";
}

function cartTotal(prices) {
  let total = 0;
  for (let i = 0; i < prices.length; i++) {
    total = total + prices[i];
  }
  if (total > 100) total = total - 10;
  return total;
}
`,
  },
  {
    name: 'Strings and search',
    code: `function countVowels(text) {
  let count = 0;
  for (const ch of text.toLowerCase()) {
    if ("aeiou".includes(ch)) count = count + 1;
  }
  return count;
}

function binarySearch(list, target) {
  let low = 0;
  let high = list.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (list[mid] === target) return mid;
    if (list[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}
`,
  },
];
