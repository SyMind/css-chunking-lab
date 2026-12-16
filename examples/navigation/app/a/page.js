import Link from "next/link";
import "./page.css";
import s from "./demo.module.css";
export default function Page() {
  return (
    <main>
      <div data-page="a" className={"price " + s.probe}>
        App a
      </div>
      <Link href="/b" prefetch={false}>
        Go b
      </Link>
    </main>
  );
}
