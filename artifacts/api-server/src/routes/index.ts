import { Router, type IRouter } from "express";
import healthRouter from "./health";
import shogiRouter from "./shogi";

const router: IRouter = Router();

router.use(healthRouter);
router.use(shogiRouter);

export default router;
