import Link from "next/link";
import "./page.css";
import s from "./demo.module.css";
export default function Page() {
  return (
    <main>
      <div data-page="b" className={"price " + s.probe}>
        App b
      </div>
      <Link href="/a" prefetch={false}>
        Go a
      </Link>
    </main>
  );
}
