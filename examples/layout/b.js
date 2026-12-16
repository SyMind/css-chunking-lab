import Header from "./Header";
import Title from "./Title";
import Content from "./Content";
import Footer from "./Footer";

document.querySelector("main").innerHTML =
  Header() + Title() + Content() + Footer();
