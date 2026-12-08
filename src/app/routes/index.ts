import { IRoute } from "@/types/app.js";
import UserRoutes from "./user-routes.js";

const routes: IRoute[] = [...Object.values(UserRoutes)];

export default routes;
