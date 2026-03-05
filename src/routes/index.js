import express from 'express';
import Routes from './route.js';
import saRouter from './saRouter.js';
import haRouter from './haRouter.js';

const router = express.Router();
router.get('/', (req, res) => {
  res.send('Welcome To Ehr API');
});
router.use(Routes);
router.use(saRouter);
router.use(haRouter);
export default router;
