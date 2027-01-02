import "../../design/look/style.css";
import "../../design/screens/screens.css";
import "./phone.css";
import { render } from "preact";
import { beside } from "../ui/advisor.beside";
import { far } from "../ui/far";
import { farHost } from "./host";
import { Phone } from "./Phone";
import { FarStore } from "./store";

const store = new FarStore(farHost, (actions) => far!.act(actions));
render(<Phone store={store} host={farHost} advisor={beside()} />, document.getElementById("root")!);
