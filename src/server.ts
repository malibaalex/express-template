import App from "./app/app.js";

import routes from "./app/routes/index.js";

const app = new App(routes);

app.listen();
