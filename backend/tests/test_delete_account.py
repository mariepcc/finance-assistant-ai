from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models import Budget, Category, Profile, Transaction
from tests.conftest import MakeUser


async def test_delete_account_removes_only_own_data(
    client: AsyncClient,
    make_user: MakeUser,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    alice_id, alice, alice_cats = await make_user()
    bob_id, bob, bob_cats = await make_user()
    for headers, cats in ((alice, alice_cats), (bob, bob_cats)):
        body = {
            "type": "expense",
            "amount": "20.00",
            "category_id": cats["Jedzenie"],
            "occurred_on": "2026-11-05",
        }
        assert (await client.post("/transactions", json=body, headers=headers)).status_code == 201
        budget = {"amount": "500.00"}
        r = await client.put(f"/budgets/{cats['Jedzenie']}", json=budget, headers=headers)
        assert r.status_code == 200, r.text

    assert (await client.delete("/me", headers=alice)).status_code == 204

    async with session_factory() as s:
        for model in (Transaction, Budget, Category):
            alice_rows = await s.scalar(
                select(func.count()).select_from(model).where(model.user_id == alice_id)
            )
            bob_rows = await s.scalar(
                select(func.count()).select_from(model).where(model.user_id == bob_id)
            )
            assert alice_rows == 0
            assert bob_rows and bob_rows > 0
        assert await s.get(Profile, alice_id) is None
        assert await s.get(Profile, bob_id) is not None

    fresh = (await client.get("/me", headers=alice)).json()
    assert fresh["gdpr_consent_at"] is None
    assert (await client.get("/transactions", headers=bob)).json()["items"] != []


async def test_delete_account_requires_auth(client: AsyncClient) -> None:
    assert (await client.delete("/me")).status_code == 401
