import { Router, type IRouter } from "express";
import healthRouter from "./health";
import homeworkRouter from "./homework";
import pronunciationRouter from "./pronunciation";

const router: IRouter = Router();

router.use(healthRouter);
router.use(homeworkRouter);
router.use(pronunciationRouter);

export default router;
