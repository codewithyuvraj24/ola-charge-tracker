"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { MonthlyData } from "@/lib/ev/types";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

const monthlyChartConfig = {
  expenditure: {
    label: "Spending",
    color: "hsl(var(--chart-1))",
  },
  electricity: {
    label: "Electricity (kWh)",
    color: "hsl(var(--chart-2))",
  },
} satisfies ChartConfig;

interface AnalyticsChartsProps {
  monthlyData: MonthlyData[];
  currency: string;
}

export function AnalyticsCharts({ monthlyData, currency }: AnalyticsChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">
            Monthly Charging Bill ({currency})
          </CardTitle>
          <CardDescription className="text-xs">
            How much you spent each month
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <ChartContainer config={monthlyChartConfig} className="h-64 w-full">
            <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value) => (
                      <span className="font-mono-num font-semibold text-foreground">
                        {formatCurrency(Number(value), currency)}
                      </span>
                    )}
                  />
                }
              />
              <Bar
                dataKey="expenditure"
                fill="var(--color-expenditure)"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">
            Monthly Electricity (kWh)
          </CardTitle>
          <CardDescription className="text-xs">
            Units of electricity used per month
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <ChartContainer config={monthlyChartConfig} className="h-64 w-full">
            <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="elecGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-electricity)" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="var(--color-electricity)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    indicator="line"
                    formatter={(value) => (
                      <span className="font-mono-num font-semibold text-foreground">
                        {formatNumber(Number(value), 2)} kWh
                      </span>
                    )}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="electricity"
                stroke="var(--color-electricity)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#elecGrad)"
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}
