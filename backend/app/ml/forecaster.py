"""
Demand forecasting model.

MVP: Simple moving average over sales history.
Phase 3: Replace with Facebook Prophet for seasonal decomposition + trend detection.
"""

from datetime import date, timedelta

import structlog

from app.db.supabase_client import supabase

logger = structlog.get_logger()


async def forecast_demand(
    store_id: str,
    product_id: str,
    days_ahead: int = 30,
) -> list[dict]:
    """
    Forecast daily demand for a product.
    Returns a list of {date, predicted_quantity} dicts.
    """
    if supabase is None:
        return _flat_forecast(0.0, days_ahead)

    # Fetch historical sales
    sales_result = (
        supabase.table("sales")
        .select("sale_date, quantity")
        .eq("product_id", product_id)
        .order("sale_date")
        .limit(90)
        .execute()
    )
    sales = sales_result.data or []

    if len(sales) < 7:
        # Not enough data — return flat forecast
        avg_qty = sum(s.get("quantity", 0) for s in sales) / max(len(sales), 1)
        return _flat_forecast(avg_qty, days_ahead)

    return _moving_average_forecast(sales, days_ahead)


def _moving_average_forecast(sales: list[dict], days_ahead: int) -> list[dict]:
    """7-day simple moving average forecast."""
    quantities = [s.get("quantity", 0) for s in sales]
    window = min(7, len(quantities))
    recent_avg = sum(quantities[-window:]) / window

    result = []
    base_date = date.today()
    for i in range(days_ahead):
        result.append(
            {
                "date": str(base_date + timedelta(days=i + 1)),
                "predicted_quantity": round(recent_avg * (1 + 0.02 * (i // 7)), 1),
            }
        )
    return result


def _flat_forecast(avg: float, days_ahead: int) -> list[dict]:
    base_date = date.today()
    return [
        {
            "date": str(base_date + timedelta(days=i + 1)),
            "predicted_quantity": round(avg, 1),
        }
        for i in range(days_ahead)
    ]


class ProphetForecaster:
    """Phase 3: Facebook Prophet seasonal demand forecaster."""

    def __init__(self):
        self.model = None

    def fit(self, sales_data: list[dict]):
        """Fit Prophet model on sales history."""
        # import pandas as pd
        # from prophet import Prophet
        # df = pd.DataFrame(sales_data)
        # df = df.rename(columns={"sale_date": "ds", "quantity": "y"})
        # self.model = Prophet(yearly_seasonality=True, weekly_seasonality=True)
        # self.model.fit(df)
        pass

    def predict(self, days_ahead: int) -> list[dict]:
        if self.model is None:
            return []
        # future = self.model.make_future_dataframe(periods=days_ahead)
        # forecast = self.model.predict(future)
        # return forecast[["ds", "yhat"]].tail(days_ahead).to_dict("records")
        return []
