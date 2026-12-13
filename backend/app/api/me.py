from datetime import date

from fastapi import APIRouter, HTTPException, Response, status

from app.api.deps import SessionDep
from app.auth import CurrentUserDep
from app.repositories import profiles as profiles_repo
from app.schemas.profile import ConsentIn, OpeningBalanceIn, ProfileOut, ProfileUpdate
from app.services import onboarding

router = APIRouter(prefix="/me", tags=["profil"])


@router.get("", response_model=ProfileOut)
async def get_me(user: CurrentUserDep, session: SessionDep) -> ProfileOut:
    profile = await profiles_repo.get_or_create(session, user.id)
    await session.commit()
    return ProfileOut.model_validate(profile)


@router.patch("", response_model=ProfileOut)
async def update_me(data: ProfileUpdate, user: CurrentUserDep, session: SessionDep) -> ProfileOut:
    profile = await profiles_repo.get_or_create(session, user.id)
    for field, value in data.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(profile, field, value)
    await session.commit()
    await session.refresh(profile)
    return ProfileOut.model_validate(profile)


@router.put("/opening-balance", response_model=ProfileOut)
async def set_opening_balance(
    data: OpeningBalanceIn, user: CurrentUserDep, session: SessionDep
) -> ProfileOut:
    if data.as_of > date.today():
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Data salda nie może być w przyszłości"
        )
    profile = await profiles_repo.get_or_create(session, user.id)
    profile.opening_balance = data.amount
    profile.opening_balance_on = data.as_of
    await session.commit()
    await session.refresh(profile)
    return ProfileOut.model_validate(profile)


@router.delete("/opening-balance", response_model=ProfileOut)
async def clear_opening_balance(user: CurrentUserDep, session: SessionDep) -> ProfileOut:
    profile = await profiles_repo.get_or_create(session, user.id)
    profile.opening_balance = None
    profile.opening_balance_on = None
    await session.commit()
    await session.refresh(profile)
    return ProfileOut.model_validate(profile)


@router.post("/consent", response_model=ProfileOut)
async def accept_consent(data: ConsentIn, user: CurrentUserDep, session: SessionDep) -> ProfileOut:
    if not data.accepted:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Zgoda jest wymagana")
    profile = await profiles_repo.get_or_create(session, user.id)
    profile = await onboarding.accept_consent(session, profile, data.default_currency)
    await session.commit()
    await session.refresh(profile)
    return ProfileOut.model_validate(profile)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(user: CurrentUserDep, session: SessionDep) -> Response:
    await profiles_repo.delete_account(session, user.id)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
