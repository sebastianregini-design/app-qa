import {z} from "zod"

export const INITIAL_CASH = 1_000_000

export const resetResponseSchema = z.object({
  ok: z.literal(true),
})

export const instrumentSchema = z.object({
  id: z.number().int().positive(),
  ticker: z.string().min(1),
  name: z.string().min(1),
  type: z.string().min(1),
  last_price: z.number().nonnegative(),
  close_price: z.number().nonnegative(),
})

export const instrumentsResponseSchema = z.array(instrumentSchema)

export const holdingSchema = z.object({
  instrument_id: z.number().int().positive(),
  ticker: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  last_price: z.number().nonnegative(),
  close_price: z.number().nonnegative(),
  avg_cost_price: z.number().nonnegative(),
})

export const portfolioResponseSchema = z.object({
  cash: z.number().nonnegative(),
  holdings: z.array(holdingSchema),
})

export const orderSideSchema = z.enum(["BUY", "SELL"])

export const orderTypeSchema = z.enum(["MARKET", "LIMIT"])

export const orderStatusSchema = z.enum(["PENDING", "FILLED", "REJECTED"])

export const orderResponseSchema = z.object({
  id: z.number().int().positive(),
  candidate_id: z.string().min(1),
  instrument_id: z.number().int().positive(),
  side: orderSideSchema,
  type: orderTypeSchema,
  quantity: z.number().int().positive(),
  price: z.number().nonnegative(),
  status: orderStatusSchema,
  created_at: z.string().min(1),
})

export const ordersResponseSchema = z.array(orderResponseSchema)

export const errorResponseSchema = z.object({
  error: z.string().min(1),
})

export type Instrument = z.infer<typeof instrumentSchema>
export type Holding = z.infer<typeof holdingSchema>
export type Order = z.infer<typeof orderResponseSchema>
