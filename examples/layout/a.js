import Header from "./Header";
import Sidebar from "./Sidebar";
import Title from "./Title";
import Author from "./Author";
import Content from "./Content";
import Feedback from "./Feedback";
import Footer from "./Footer";

document.querySelector("main").innerHTML =
  Header() + Sidebar() + Title() + Author() + Content() + Feedback() + Footer();
