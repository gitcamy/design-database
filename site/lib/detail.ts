// Restart the demo, and move between components with the arrow keys.
const frame = document.getElementById("demo") as HTMLIFrameElement;
document.getElementById("restart")!.addEventListener("click", () => { frame.src = frame.src; });

const page = document.querySelector<HTMLElement>(".detail")!;
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
  // Leave the arrows alone where they already scroll or edit something.
  if ((e.target as HTMLElement).closest("input, textarea, select, pre, .table")) return;
  if (e.key === "ArrowLeft") location.href = page.dataset.prev!;
  if (e.key === "ArrowRight") location.href = page.dataset.next!;
});
