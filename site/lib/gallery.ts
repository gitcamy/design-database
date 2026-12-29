// Filter and sort the gallery. The filter lives in the URL, so a filtered view can be linked.
const grid = document.getElementById("grid")!;
const cards = [...grid.children] as HTMLElement[];
const chips = [...document.querySelectorAll<HTMLButtonElement>(".chips button")];
const sort = document.getElementById("sort") as HTMLSelectElement;
const status = document.getElementById("status")!;
const name = (c: HTMLElement) => c.querySelector(".name")!.textContent!.trim();
const num = (c: HTMLElement) => Number(c.dataset.number);

const orders: Record<string, (a: HTMLElement, b: HTMLElement) => number> = {
  new: (a, b) => b.dataset.added!.localeCompare(a.dataset.added!) || num(b) - num(a),
  number: (a, b) => num(a) - num(b),
  name: (a, b) => name(a).localeCompare(name(b)),
};

function filter(type: string) {
  if (!chips.some((c) => c.dataset.type === type)) type = "";
  for (const c of chips) c.setAttribute("aria-pressed", String(c.dataset.type === type));
  for (const c of cards) c.hidden = !!type && c.dataset.type !== type;
  return type;
}

for (const chip of chips) chip.addEventListener("click", () => {
  const type = filter(chip.dataset.type!);
  const url = new URL(location.href);
  type ? url.searchParams.set("type", type) : url.searchParams.delete("type");
  history.replaceState(null, "", url);
  const n = cards.filter((c) => !c.hidden).length;
  status.textContent = `${n} component${n === 1 ? "" : "s"}`;
});
sort.addEventListener("change", () => grid.append(...cards.sort(orders[sort.value])));

filter(new URLSearchParams(location.search).get("type") ?? "");
if (sort.value !== "new") grid.append(...cards.sort(orders[sort.value])); // restored by the browser on Back
