# AI 확인 카드 표시 차이 목록

SCR-AIM-012 확인 카드(CARD 도구)를 도구마다 두 장씩 그려 비교한 결과다(2026-12-01, LJS). 마일스톤 "확인 카드 칸 표시 통일"(2026-12-01)에서 사람이 정한 기준은 아래 "정한 기준" 절에 있고, 표의 차이는 그 기준으로 고쳤다(F는 프론트만 고침, ai가 카드에 동사를 싣는 연결 남음).

- 보는 곳: `yarn dev`(개발 모드) → `/dev/action-cards`(로그인 필요). 카드는 실제 `ActionCard`, 버튼은 서버에 보내지 않는다
- 기준 도구 목록: `src/pages/dev/actionCardCatalog.json`(백엔드 `GET /internal/ai/tools`의 CARD 58개 + ai `data/tool_prompts.yaml` label, 다시 만드는 법은 `ActionCardsDevPage.jsx` 머리 주석)
- 캡처: `.playwright-mcp/action-cards/1440/<도구>.png`·`390/<도구>.png`(git 제외, 로컬). 390 캡처는 고정 헤더·플로팅 캐릭터가 카드 위에 겹쳐 찍힌 장이 있다(카드와 무관)
- 두 장: "빈 칸" = 필수 칸 비움 + 반려동물 이름 칩(카드에서 입력하는 상태), "값 참" = 칸 형식대로 예시 값(날짜 오늘, 코드 첫 코드, 숫자 1, 글 "예시", 목록 1줄, 반려동물 첫 아이)

## 예시 값 때문에 생긴 것(차이 아님)

- 없는 번호(초대 1·검진기록 1·관찰 항목 1·아이템 1)는 이름을 못 찾아 "초대 1"·"1개"로 보인다. 실제 카드는 이름이 보인다
- 조건부 칸(rules)을 맞추지 않아 "일상관리 + 주기 1주"처럼 실제로 오지 않는 조합이 있다. `draft_pet` 값 참 [확인]이 꺼진 것도 예시 값 조합 때문
- 수정 카드(`…_update`) 빈 칸은 받은 칸이 없어 반려동물 줄만 보인다(수정 카드는 받은 칸만 보이는 규칙, FN-AIM-012-10)
- 빈 칸 삭제 카드는 반려동물 경로 번호를 비워 [삭제]가 꺼져 있다

## 차이와 추천 기준

| 표시 | 차이 | 보이는 곳 | 추천 기준 |
| --- | --- | --- | --- |
| A | 칸 이름이 영어 그대로 | `draft_expense` `expndInptMthCd`·`lines`(`ACTION_FIELD_NAMES`에 없음) | `lines` → "반려동물별 금액". `expndInptMthCd`(입력 방식, 대화창에서는 늘 직접입력)는 카드에서 숨김(값은 그대로 보냄). 이름표 없는 칸이 새로 생기면 모음 화면에서 바로 보이게 |
| B1 | 펼침 목록 빈 칸 안내가 두 번 | 드롭다운 안 "골라 주세요" + 아래 빨간 "골라 주세요"(분류·털색·부위). 검사 수치·처방·기타 검사·반복 예방의 검진기록 칸도 드롭다운 안 "검진기록을 골라 주세요" + 아래 "넣을 검진기록을 골라 주세요"(반려동물을 고른 뒤) | 드롭다운은 빨간 테두리 + 안 글만, 아래 줄 없음 |
| B2 | 카드에서 채울 수 없는 빈 필수 칸이 값 자리 큰 빨간 "입력해 주세요"(16px)만, 어떻게 채우는지 안내 없음. 카드에서 입력하는 칸의 안내는 입력칸 아래 14px | 초대 수락·초대 보내기 반려동물, 착용·구매 아이템, 반려동물 등록 품종, 검사 수치, 관찰 기록 관찰 항목, 지출 `lines`, 영수증 반려동물별 기록. 장소만 아래 회색 "어느 장소인지 말로 알려 주세요" | 값 자리 빨간 "입력해 주세요" 아래에 회색 "말로 알려 주세요" 한 줄(장소와 같은 모양), 글자 크기는 다른 빈 칸 안내와 같게 |
| B3 | 사진 칸 빈 칸 안내가 두 번이고 문구도 다름 | 칸 안 "사진을 올려 주세요"(프로필은 "프로필 사진을 올려 주세요") + 아래 빨간 "입력해 주세요"(관찰) 또는 "사진을 올려 주세요"(프로필) | 평소에는 칸 안 문구 + 빨간 점선 테두리만, 아래 줄은 사진 없이 확인 말이 왔을 때만("사진을 올려야 등록돼요"·프로필 "사진을 올려 주세요") |
| B4 | 반려동물을 아직 안 골라 검진기록을 못 고를 때 안내가 회색 | 처방·기타 검사·반복 예방·검사 수치 "반려동물을 먼저 골라 주세요" | 그대로(회색 = 먼저 할 일, 빨강 = 빈 칸) 또는 빨강으로 통일 중 결정 |
| C1 | 목록 칸(줄 여러 개) 값 모양이 세 가지 | 지출 `lines` "탄이 · 금액(원) 1"(칸 이름과 값을 한 줄로), 영수증 반려동물별 기록 "탄이 · 검진유형 정기검진 · … · 처방약 1건"(긴 한 줄이 꺾임), 검사 수치는 표 | 한 줄 = 반려동물 하나, 반려동물 이름 굵게 + 아래 "칸 이름 값" 작은 줄들. 검사 수치처럼 칸이 같은 여러 줄만 표 |
| C2 | 번호 목록 이름을 못 찾으면 "N개", 한 개 번호는 "초대 1"처럼 칸 이름 + 번호 | 아이템 구매·착용, 초대 수락·보내기 반려동물 / 초대·검진기록·관찰 항목 | 실제 대화에선 이름이 와서 드묾. 못 찾으면 둘 다 "N개"로(번호는 회원에게 뜻 없음) |
| C3 | Y/N 글 칸이 예/아니요가 아니라 글자로 | `draft_pet`·`draft_pet_update` "체중 범위 직접 입력"(`bdwgRngDrctInptYn`, type string) | Y→예, N→아니요로 보이기(칸 이름이 …Yn이고 값이 Y/N이면) |
| C4 | 단위를 칸 이름에 둔 칸과 값에 붙인 칸이 섞임 | "몸무게(kg) 1"·"금액(원) 1"·"월 지출 한도(원)"·"크기 1"(단위 없음)·"수치 1"(단위 칸 따로), 아이템은 "1,200P" | 값에 단위를 붙임("4.2kg"·"30,000원"), 칸 이름에서 괄호 단위 뺌. 단위 칸이 따로 있는 검사 수치는 그대로 |
| D | 칸 이름이 두 줄로 꺾임(이름 칸 1440 104px·390 88px) | 1440: 알림 설정 "펫돌봄 거래 상태 알림"·"실종 제보 글 만료 예고"·"월 지출 한도 초과 알림", "기본 이미지로 되돌리기". 390: "체중 범위 직접 입력", `expndInptMthCd`는 값과 붙음 | 이름 칸 폭은 두고 이름을 짧게("거래 상태 알림"·"실종글 만료 예고"·"지출 한도 초과"·"기본 이미지로"·"체중 범위 입력") |
| E | 반려동물 칩이 많으면 카드 위를 크게 차지 | 반려동물 칩이 있는 카드 전부(검증 계정 10마리 → 1440 4줄·390 10줄 이상) | 그대로(반려동물 수는 보통 적음) 또는 6마리 넘으면 드롭다운(코드 칸과 같은 기준) 중 결정 |
| F | 같은 "취소·해제" 일인데 버튼이 다름 | DELETE라 빨간 [삭제]: 케어 완료 취소·마지막 투약 취소·공동양육 해제. POST라 [확인]: 초대 취소·초대 거절 | 버튼 글을 카드 동사로(취소·해제·거절), 색은 되돌릴 수 없는 일만 빨강 — ai가 동사를 카드에 실어 줘야 함(핸드오프 "연동 해제 카드 버튼 글"과 같은 일) |
| G | 삭제 카드에 대상 글이 없으면 제목과 버튼만 | 삭제 카드 전부(대상 글 `targetText`가 비면) | ai가 늘 대상 글을 싣는지 확인, 비면 "무엇을 지울지 말로 알려 주세요" 회색 한 줄 |
| H | 같은 코드 칸이 값 개수로 칩(6개 이하)·드롭다운(7개 이상)으로 갈림 | 지출 분류(7)·털색·부위는 드롭다운, 일정 종류(4)·검진유형(5)·예방 항목·주기·알림 시점은 칩 | 그대로(개수 기준 유지). B1만 고치면 됨 |

## 정한 기준 (2026-12-01, 사람 결정 "추천안대로")

| 표시 | 정한 기준 | 상태 |
| --- | --- | --- |
| A | `lines` → "반려동물별 금액", `expndInptMthCd`("입력 방식")는 값이 있으면 줄을 숨김(값은 보냄, 비어 오면 줄을 보임 — `actionForm.js` `HIDDEN_ROW_FIELDS`). 모음 화면 머리에 "이름표 없는 칸 N개"와 도구·칸 목록 | 고침 |
| B1 | 드롭다운은 빨간 테두리 + 안 글만 | 추가-2(앞 마일스톤)로 풀림 |
| B2 | 카드에서 못 채우는 빈 필수 칸: 빨간 "입력해 주세요"(14px) 아래 회색 "말로 알려 주세요"(장소는 "어느 장소인지 말로 알려 주세요") | 고침 |
| B3 | 사진 칸 아래 줄은 사진 없이 확인 말이 왔을 때만 | 추가-5(앞 마일스톤)로 풀림 |
| B4 | "반려동물을 먼저 골라 주세요"는 회색 그대로(회색 = 먼저 할 일, 빨강 = 빈 칸) | 그대로 |
| C1 | 목록 칸 한 줄 = 반려동물 하나, 이름 굵게 + 아래 "칸 이름 값" 14px 줄. 검사 수치는 표 | 고침 |
| C2 | 번호 이름을 못 찾으면 모두 "N개"(초대·검진기록·관찰 항목 한 개 번호는 "1개") | 고침 |
| C3 | `…Yn` 글 칸의 Y/N은 예/아니요 | 고침 |
| C4 | 단위는 값 뒤("4.2kg"·"30,000원"·관찰 크기 "mm", 건강 일지 수치는 기록 지표로 kg·g·ml·분, 지표가 없는 건강 일지 수정 카드는 단위 없음), 칸 이름에서 괄호 단위 뺌, 입력 칸은 오른쪽에 단위 글자(`actionFields.js` `ACTION_FIELD_UNITS`). 검사 수치 단위 칸은 그대로 | 고침 |
| D | 단어 단위 줄바꿈(추가-7) + 이름 줄이기: "거래 상태 알림"·"실종글 만료 예고"·"지출 한도 초과"·"기본 이미지로"·"체중 범위 입력"·"앱 알림 받기"·"목표 초기화"(390에서 꺾이던 것) | 고침 |
| E | 반려동물 칩은 많아도 그대로 | 그대로 |
| F | 버튼 글을 카드 동사(`card.verb`, ai `tool_prompts.yaml` `verb`)로: [해제]·[거절]·[수락]·[지정]·[구매]·[종료]·[저장]·[변경]·[삭제]. 동사가 등록·수정·진행·취소면 [확인]·[취소]. 빨강은 동사가 삭제·해제·거절일 때만(케어 완료 취소·마지막 투약 취소도 파랑), 동사가 없으면 지금처럼 지우는 도구 빨간 [삭제] — `actionForm.js` `actionButton`(2026-12-01). 실제 대화는 ai가 카드에 `verb`를 실어야 바뀜 | 고침(ai 연결 남음) |
| G | 삭제 카드 대상 글이 비면 회색 "무엇을 지울지 말로 알려 주세요" | 고침 |
| H | 칩·드롭다운 개수 기준 유지 | 그대로 |
| 반려동물 칩 | 빈 필수면 빨간 테두리·글자, 긴 이름은 말줄임(전체 이름은 title) | 고침 |
| 칸 이름 높이 | 입력하는 줄(761 이상)은 칸 이름을 입력 높이 가운데에(입력 40px·칩 36px·반려동물 칩 32px) | 고침 |

## 도구별

표시는 위 표의 차이. "—"는 이번 비교에서 차이를 찾지 못한 카드.

| 도메인 | 카드 | 도구 | 차이 | 캡처 |
| --- | --- | --- | --- | --- |
| 반려동물 | 공동양육 초대 수락 | `accept_caregiver_invitation` | B2 C2 | `1440/accept_caregiver_invitation.png` · `390/accept_caregiver_invitation.png` |
| 건강기록 | 케어 완료 취소 | `cancel_care_completion` | F G | `1440/cancel_care_completion.png` · `390/cancel_care_completion.png` |
| 반려동물 | 공동양육 초대 취소 | `cancel_caregiver_invitation` | F | `1440/cancel_caregiver_invitation.png` · `390/cancel_caregiver_invitation.png` |
| 건강기록 | 마지막 투약 취소 | `cancel_last_dose` | F G | `1440/cancel_last_dose.png` · `390/cancel_last_dose.png` |
| 건강기록 | 케어 항목 삭제 | `delete_care_item` | G | `1440/delete_care_item.png` · `390/delete_care_item.png` |
| 반려동물 | 공동양육 초대 삭제 | `delete_caregiver_invitation` | G | `1440/delete_caregiver_invitation.png` · `390/delete_caregiver_invitation.png` |
| 건강기록 | 검진기록 삭제 | `delete_checkup` | G | `1440/delete_checkup.png` · `390/delete_checkup.png` |
| 건강기록 | 건강 일지 삭제 | `delete_daily_health_record` | G | `1440/delete_daily_health_record.png` · `390/delete_daily_health_record.png` |
| 건강기록 | 기타검사 삭제 | `delete_etc_inspection` | G | `1440/delete_etc_inspection.png` · `390/delete_etc_inspection.png` |
| 가계부 | 지출 삭제 | `delete_expense` | G | `1440/delete_expense.png` · `390/delete_expense.png` |
| 가계부 | 지출 여러 건 삭제 | `delete_expenses` | G | `1440/delete_expenses.png` · `390/delete_expenses.png` |
| 가계부 | 지출 조건 삭제 | `delete_expenses_by_condition` | E | `1440/delete_expenses_by_condition.png` · `390/delete_expenses_by_condition.png` |
| 건강기록 | 관찰 기록 삭제 | `delete_observation_cycle` | G | `1440/delete_observation_cycle.png` · `390/delete_observation_cycle.png` |
| 반려동물 | 반려동물 삭제 | `delete_pet` | G | `1440/delete_pet.png` · `390/delete_pet.png` |
| 플레이스 | 즐겨찾기 삭제 | `delete_place_bookmark` | G | `1440/delete_place_bookmark.png` · `390/delete_place_bookmark.png` |
| 건강기록 | 처방약 삭제 | `delete_prescription` | G | `1440/delete_prescription.png` · `390/delete_prescription.png` |
| 건강기록 | 반복 예방 삭제 | `delete_repeat_prevention` | G | `1440/delete_repeat_prevention.png` · `390/delete_repeat_prevention.png` |
| 건강기록 | 일정 삭제 | `delete_schedule` | G | `1440/delete_schedule.png` · `390/delete_schedule.png` |
| 건강기록 | 케어 완료 체크 | `draft_care_completion` | E | `1440/draft_care_completion.png` · `390/draft_care_completion.png` |
| 건강기록 | 케어 항목 등록 | `draft_care_item` | E | `1440/draft_care_item.png` · `390/draft_care_item.png` |
| 건강기록 | 케어 항목 수정 | `draft_care_item_update` | E | `1440/draft_care_item_update.png` · `390/draft_care_item_update.png` |
| 반려동물 | 공동양육 초대 보내기 | `draft_caregiver_invitation` | B2 C2 | `1440/draft_caregiver_invitation.png` · `390/draft_caregiver_invitation.png` |
| 건강기록 | 검진기록 등록 | `draft_checkup` | E | `1440/draft_checkup.png` · `390/draft_checkup.png` |
| 건강기록 | 검진기록 수정 | `draft_checkup_update` | E | `1440/draft_checkup_update.png` · `390/draft_checkup_update.png` |
| 건강기록 | 건강 일지 기록 | `draft_daily_health_record` | C4 E | `1440/draft_daily_health_record.png` · `390/draft_daily_health_record.png` |
| 건강기록 | 건강 일지 수정 | `draft_daily_health_record_update` | C4 E | `1440/draft_daily_health_record_update.png` · `390/draft_daily_health_record_update.png` |
| 반려동물 | 아이템 장착 | `draft_equipped_items` | B2 C2 | `1440/draft_equipped_items.png` · `390/draft_equipped_items.png` |
| 건강기록 | 기타검사 등록 | `draft_etc_inspection` | B1 B4 E | `1440/draft_etc_inspection.png` · `390/draft_etc_inspection.png` |
| 건강기록 | 기타검사 수정 | `draft_etc_inspection_update` | E | `1440/draft_etc_inspection_update.png` · `390/draft_etc_inspection_update.png` |
| 가계부 | 지출 등록 | `draft_expense` | A B1 B2 C1 C4 D H | `1440/draft_expense.png` · `390/draft_expense.png` |
| 가계부 | 월 지출 한도 설정 | `draft_expense_limit` | C4 | `1440/draft_expense_limit.png` · `390/draft_expense_limit.png` |
| 가계부 | 지출 수정 | `draft_expense_update` | C4 E | `1440/draft_expense_update.png` · `390/draft_expense_update.png` |
| 건강기록 | 검사 수치 수정 | `draft_inspection_value_update` | C4 E | `1440/draft_inspection_value_update.png` · `390/draft_inspection_value_update.png` |
| 건강기록 | 검사 수치 저장 | `draft_inspection_values` | B1 B2 B4 C1 E | `1440/draft_inspection_values.png` · `390/draft_inspection_values.png` |
| 반려동물 | 아이템 구매 | `draft_item_purchase` | B2 C2 | `1440/draft_item_purchase.png` · `390/draft_item_purchase.png` |
| 회원 | 닉네임 수정 | `draft_member_nickname_update` | — | `1440/draft_member_nickname_update.png` · `390/draft_member_nickname_update.png` |
| 회원 | 프로필 사진 수정 | `draft_member_profile_update` | B3 D | `1440/draft_member_profile_update.png` · `390/draft_member_profile_update.png` |
| 알림 | 알림 설정 변경 | `draft_notification_settings` | D H | `1440/draft_notification_settings.png` · `390/draft_notification_settings.png` |
| 건강기록 | 관찰 기록 추가 | `draft_observation_cycle` | B2 B3 C4 E | `1440/draft_observation_cycle.png` · `390/draft_observation_cycle.png` |
| 건강기록 | 관찰 기록 수정 | `draft_observation_cycle_update` | B3 C4 E | `1440/draft_observation_cycle_update.png` · `390/draft_observation_cycle_update.png` |
| 건강기록 | 관찰 항목 등록 | `draft_observation_item` | B1 B3 C4 E H | `1440/draft_observation_item.png` · `390/draft_observation_item.png` |
| 반려동물 | 반려동물 등록 | `draft_pet` | B1 B2 C3 C4 D H | `1440/draft_pet.png` · `390/draft_pet.png` |
| 반려동물 | 반려동물 정보 수정 | `draft_pet_update` | C3 C4 D E | `1440/draft_pet_update.png` · `390/draft_pet_update.png` |
| 플레이스 | 장소 즐겨찾기 | `draft_place_bookmark` | B2 | `1440/draft_place_bookmark.png` · `390/draft_place_bookmark.png` |
| 건강기록 | 처방약 등록 | `draft_prescription` | B1 B4 E | `1440/draft_prescription.png` · `390/draft_prescription.png` |
| 건강기록 | 처방약 수정 | `draft_prescription_update` | E | `1440/draft_prescription_update.png` · `390/draft_prescription_update.png` |
| 가계부 | 영수증 검진기록 등록 | `draft_receipt_checkup` | E | `1440/draft_receipt_checkup.png` · `390/draft_receipt_checkup.png` |
| 가계부 | 영수증 저장 | `draft_receipt_save` | B2 C1 | `1440/draft_receipt_save.png` · `390/draft_receipt_save.png` |
| 건강기록 | 반복 예방 등록 | `draft_repeat_prevention` | B1 B4 E H | `1440/draft_repeat_prevention.png` · `390/draft_repeat_prevention.png` |
| 건강기록 | 일정 등록 | `draft_schedule` | E | `1440/draft_schedule.png` · `390/draft_schedule.png` |
| 건강기록 | 일정 수정 | `draft_schedule_update` | E | `1440/draft_schedule_update.png` · `390/draft_schedule_update.png` |
| 건강기록 | 관찰 종료 | `end_observation_item` | E | `1440/end_observation_item.png` · `390/end_observation_item.png` |
| 알림 | 알림 모두 읽음 처리 | `mark_all_notifications_read` | — | `1440/mark_all_notifications_read.png` · `390/mark_all_notifications_read.png` |
| 알림 | 알림 읽음 처리 | `mark_notification_read` | — | `1440/mark_notification_read.png` · `390/mark_notification_read.png` |
| 회원 | 튜토리얼 그만 보기 | `mark_service_tutorial_viewed` | — | `1440/mark_service_tutorial_viewed.png` · `390/mark_service_tutorial_viewed.png` |
| 반려동물 | 공동양육 초대 거절 | `reject_caregiver_invitation` | F | `1440/reject_caregiver_invitation.png` · `390/reject_caregiver_invitation.png` |
| 반려동물 | 대표 반려동물 지정 | `set_representative_pet` | E | `1440/set_representative_pet.png` · `390/set_representative_pet.png` |
| 반려동물 | 공동양육 해제 | `unlink_caregiver` | F G | `1440/unlink_caregiver.png` · `390/unlink_caregiver.png` |
