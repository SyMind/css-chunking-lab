import Link from "next/link";
import "../base.css";
import "./sale.css";
import "../theme.css";

export default function Page() {
  return (
    <main data-page="a">
      <p className="price sale">普通价 ¥99</p>
      <p className="price sale vip">贵宾价 ¥79</p>
      <Link href="/b" prefetch={false}>
        切换页面
      </Link>
    </main>
  );
}
