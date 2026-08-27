import {expectApiErrorResponse} from "../../support/assertions/error-response.assertions"
import {test} from "../../support/fixtures"

const statefulEndpoints = [
  {
    method: "GET",
    path: "/portfolio",
  },
  {
    method: "GET",
    path: "/orders",
  },
  {
    method: "POST",
    path: "/reset",
  },
] as const

test.describe("[API-02] Required headers", () => {
  test(
    "[API-02] Requests without X-Enable-Bugs are rejected",
    {
      tag: ["@api", "@p0", "@regression"],
    },
    async ({api}) => {
      const response = await api.raw({
        method: "GET",
        path: "/",
        bugsTier: null,
      })

      expectApiErrorResponse(response, {
        status: 400,
        messageIncludes: ["X-Enable-Bugs", "off", "easy", "medium", "hard"],
      })
    }
  )

  test(
    "[API-02] Unsupported X-Enable-Bugs values are rejected",
    {
      tag: ["@api", "@p0", "@regression"],
    },
    async ({api}) => {
      const response = await api.raw({
        method: "GET",
        path: "/",
        bugsTier: "unsupported",
      })

      expectApiErrorResponse(response, {
        status: 400,
        messageIncludes: ["X-Enable-Bugs", "off", "easy", "medium", "hard"],
      })
    }
  )

  for (const endpoint of statefulEndpoints) {
    test(
      `[API-02] ${endpoint.method} ${endpoint.path} requires X-Candidate-Id`,
      {
        tag: ["@api", "@p0", "@regression"],
      },
      async ({api}) => {
        const response = await api.raw({
          method: endpoint.method,
          path: endpoint.path,
          candidateId: null,
        })

        expectApiErrorResponse(response, {
          status: 400,
          messageIncludes: ["X-Candidate-Id"],
        })
      }
    )
  }
})
