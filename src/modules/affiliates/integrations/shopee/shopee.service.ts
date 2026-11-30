import { Injectable, InternalServerErrorException } from '@nestjs/common'

import axios from 'axios'

import { createHash } from 'crypto'

export interface ShopeeConversionItem {
  itemPrice?: string | number
  qty?: number
  itemTotalCommission?: string | number
}

export interface ShopeeConversionOrder {
  orderId: string | number
  orderStatus: string
  items?: ShopeeConversionItem[]
}

export interface ShopeeConversion {
  conversionId: string
  totalCommission?: string | number
  utmContent?: string
  orders?: ShopeeConversionOrder[]
}

interface ConversionReportResponse {
  data?: {
    conversionReport?: {
      nodes?: ShopeeConversion[]
      pageInfo?: {
        hasNextPage?: boolean
        scrollId?: string
      }
    }
  }
  errors?: Array<{ message: string }>
}

@Injectable()
export class ShopeeService {

  async generateAffiliateLink(productUrl: string, trackingId: string) {
    const appId = process.env.SHOPEE_APP_ID
    const secret = process.env.SHOPEE_SECRET
    const apiUrl = process.env.SHOPEE_API_URL ?? process.env.SHOPEE_BASE_URL

    if (!appId || !secret || !apiUrl) {
      throw new InternalServerErrorException('Credenciais da Shopee não configuradas.')
    }
    const endpoint = normalizeShopeeApiUrl(apiUrl)

    const query = `
    mutation GenerateShortLink(
        $originUrl: String!
        $subIds: [String!]
    ) {
        generateShortLink(
        input: {
            originUrl: $originUrl
            subIds: $subIds
        }
        ) {
        shortLink
        }
    }
    `;

    const variables = {
      originUrl: productUrl,
      subIds: [trackingId],
    }

    const payload = {
      query,
      variables,
    }

    const body = JSON.stringify(payload)

    const timestamp = Math.floor(Date.now() / 1000)

    const signature = createHash('sha256')
      .update(appId + String(timestamp) + body + secret)
      .digest('hex')

    const authorization =
      `SHA256 Credential=${appId}, ` + `Timestamp=${timestamp}, ` + `Signature=${signature}`

    const response = await axios.post(endpoint, body, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: authorization,
      },
    })

        if (response.data?.errors) {
    console.error(
        'Erro GraphQL Shopee:',
        JSON.stringify(response.data.errors, null, 2),
    );

    throw new InternalServerErrorException(
        'A Shopee retornou um erro ao gerar o link afiliado.',
    );
    }

    const affiliateUrl = response.data?.data?.generateShortLink?.shortLink

    return  {
      affiliateUrl,
      trackingId,
    }
  }

  async getConversions(startDate: Date, endDate: Date) {
    const appId = process.env.SHOPEE_APP_ID
    const secret = process.env.SHOPEE_SECRET
    const apiUrl = process.env.SHOPEE_API_URL ?? process.env.SHOPEE_BASE_URL

    if (!appId || !secret || !apiUrl) {
      throw new InternalServerErrorException('Credenciais da Shopee não configuradas.')
    }
    const endpoint = normalizeShopeeApiUrl(apiUrl)

    const start = Math.floor(startDate.getTime() / 1000)
    const end = Math.floor(endDate.getTime() / 1000)
    const nodes: ShopeeConversion[] = []
    let scrollId: string | undefined
    let hasNextPage = true

    while (hasNextPage) {
      const scrollArgument = scrollId ? `, scrollId: ${JSON.stringify(scrollId)}` : ''
      const query = `
        {
          conversionReport(
            purchaseTimeStart: ${start},
            purchaseTimeEnd: ${end},
            limit: 50${scrollArgument}
          ) {
            nodes {
              purchaseTime
              clickTime
              conversionId
              totalCommission
              utmContent
              orders {
                orderId
                orderStatus
                items {
                  itemId
                  itemName
                  itemPrice
                  qty
                  itemTotalCommission
                }
              }
            }
            pageInfo {
              limit
              hasNextPage
              scrollId
            }
          }
        }
      `
      const payload = JSON.stringify({ query })
      const timestamp = Math.floor(Date.now() / 1000).toString()
      const signature = createHash('sha256')
        .update(appId + timestamp + payload + secret)
        .digest('hex')
      const authorization = `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`
      const response = await axios.post<ConversionReportResponse>(endpoint, payload, {
        headers: {
          Authorization: authorization,
          'Content-Type': 'application/json',
        },
      })

      if (response.data.errors?.length) {
        throw new InternalServerErrorException(
          `Erro na API Shopee: ${response.data.errors[0].message}`,
        )
      }

      const report = response.data.data?.conversionReport
      if (!report) {
        throw new InternalServerErrorException('A Shopee retornou um relatório de conversões inválido.')
      }

      nodes.push(...(report.nodes ?? []))
      hasNextPage = report.pageInfo?.hasNextPage ?? false
      const nextScrollId = report.pageInfo?.scrollId

      if (hasNextPage && (!nextScrollId || nextScrollId === scrollId)) {
        throw new InternalServerErrorException('A Shopee não retornou um cursor válido para a próxima página.')
      }

      scrollId = nextScrollId
    }

    return {
      nodes,
      pageInfo: {
        hasNextPage: false,
        scrollId,
      },
    }
  }
}

export function normalizeShopeeApiUrl(apiUrl: string) {
  const endpoint = new URL(apiUrl)
  if (endpoint.pathname === '/') {
    endpoint.pathname = '/graphql'
  }
  return endpoint.toString()
}
