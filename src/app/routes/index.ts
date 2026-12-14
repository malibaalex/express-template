import UserRoutes from "@/app/routes/v1/user-routes.js";
import { IRoute } from "@/types/app.js";

const routes: IRoute[] = [...Object.values(UserRoutes)];

export default routes;
