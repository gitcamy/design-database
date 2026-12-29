import { useEffect, useState } from "react";
import AsciiInteractiveLogo from "../../components/ascii-interactive-logo/AsciiInteractiveLogo.jsx";
import { oneLine, twoLines } from "../lib/wordmark.js";

// The collection's own footer component, with this site's name and colors passed as props.
export default function SiteFooter() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return (
    <AsciiInteractiveLogo
      shape={narrow ? twoLines : oneLine}
      phrase="Source Material"
      bg="#171717"
      ink="#C4C4C4"
      aspect={narrow ? 1.5 : 5}
      margin={0.05}
      radius={narrow ? 40 : 90}
      cellWidth={narrow ? 4 : 5}
      cellHeight={narrow ? 6 : 8}
    />
  );
}
