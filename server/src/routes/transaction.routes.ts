import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import {
  listQuerySchema,
  transactionCreateSchema,
  transactionUpdateSchema,
} from "../utils/validation";
import {
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "../services/transaction.service";

const router = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const params = listQuerySchema.parse(req.query);
    res.json(await listTransactions(req.userId!, params));
  }),
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = transactionCreateSchema.parse(req.body);
    res.status(201).json(await createTransaction(req.userId!, data));
  }),
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const data = transactionUpdateSchema.parse(req.body);
    res.json(await updateTransaction(req.userId!, req.params.id, data));
  }),
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await deleteTransaction(req.userId!, req.params.id);
    res.status(204).send();
  }),
);

export default router;
