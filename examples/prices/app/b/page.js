import Link from "next/link";
import "../base.css";
import "./member.css";
import "../theme.css";

export default function Page() {
  return (
    <main data-page="b">
      <p className="price member">普通价 ¥99</p>
      <p className="price member vip">贵宾价 ¥79</p>
      <Link href="/a" prefetch={false}>
        切换页面
      </Link>
    </main>
  );
}
