import "./site.js";
import { renderWorks } from "./works.js";

renderWorks(document.getElementById("home-works"), { limit: 4 });
