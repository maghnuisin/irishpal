import { Router, type IRouter } from "express";
import healthRouter from "./health";
import homeworkRouter from "./homework";
import pronunciationRouter from "./pronunciation";
import irishWordsRouter from "./irish-words";

const router: IRouter = Router();

router.use(healthRouter);
router.use(homeworkRouter);
router.use(pronunciationRouter);
router.use(irishWordsRouter);

export default router;
