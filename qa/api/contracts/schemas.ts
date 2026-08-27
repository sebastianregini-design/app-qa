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

export const portfolioResponseSchema = z.object({
  cash: z.number().nonnegative(),
  holdings: z.array(z.unknown()),
})

export const orderStatusSchema = z.enum(["PENDING", "FILLED", "REJECTED"])

export const orderResponseSchema = z
  .object({
    status: orderStatusSchema,
  })
  .passthrough()

export const ordersResponseSchema = z.array(orderResponseSchema)

export type Instrument = z.infer<typeof instrumentSchema>

export const errorResponseSchema = z.object({
  error: z.string().min(1),
})
