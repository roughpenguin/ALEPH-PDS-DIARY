// Only the observed project milestones are backfilled. No third-party or account identifiers.
export const initialSQL = (imported:string) => [
["INSERT OR IGNORE INTO plans VALUES (?,?,?,?,?,?,?,?,?)","weather","대구 기온판 공개와 검증","2026-12-14","2026-12-16","높음","대구 현재 기온을 공개하고, 날짜가 다른 두 기록의 차이를 검증하기",45,2,imported],
["INSERT OR IGNORE INTO versions VALUES (?,?,?,?,?,?,?,?,?,?)","weather-v1","weather","대구 기온판 공개","2026-12-14","2026-12-16","높음","대구 현재 기온을 공개하고 오늘 기록 남기기",40,1,imported],
...[
 ["배포 파일과 고정 자산 검사","15","높음","검증",5],
 ["대구 기온판 공개 배포","15","높음","배포",10],
 ["첫 기온 조회와 원자료 저장","15","보통","기록",5],
 ["재방문 시 공개 기록 표시 확인","15","높음","검증",10],
 ["다음 날 기온과 전일 차이 확인","16","보통","기록",10],
 ["제출 링크와 최종 소스 대조","16","낮음","검증",5]
].map(([title,day,p,tag,m],i)=>["INSERT OR IGNORE INTO tasks VALUES (?,?,?,?,?,?,?,?,NULL)","w"+i,"weather",title,"2026-12-"+day,p,tag,m,imported]),
...["11:19","11:23","11:24","11:28"].map((h,i)=>["INSERT OR IGNORE INTO completions VALUES (?,?)","w"+i,"2026-12-15T"+h]),
...[
 [1,"11:19","11:23",4,"파일 선택 중 연결이 불안정해 업로드 창을 변경함","고정 자산과 코드 업로드 후 공개 배포. 작업 기록의 분 단위 시각으로 복원."],
 [2,"11:23","11:24",1,"","11시 23분에 7.1°C 조회 후 원본 응답 보존. 조회 및 파일 저장 시각 기준."],
 [3,"11:24","11:27",3,"기존 캐시에서 보존 기록이 0건으로 표시됨","재방문 시 최신 버전을 불러오게 수정. 공개 기록 1건 확인. 로그 기준 분 단위 복원."]
].map(([n,a,b,m,block,note],i)=>["INSERT OR IGNORE INTO logs VALUES (?,?,?,?,?,?,?)","run"+i,"w"+n,"2026-12-15T"+a,"2026-12-15T"+b,m,block,note]),
["INSERT OR IGNORE INTO plans VALUES (?,?,?,?,?,?,?,?,?)","handoff","비교 보고서 공개 점검","2026-12-15","2026-12-17","보통","배포 후 새 탭과 재방문 화면에서 최신 보고서가 보이는지 대조하기",15,1,imported],
["INSERT OR IGNORE INTO reviews VALUES (?,?,?,?,?,?)","learn1","weather","handoff","배포 후 새 탭과 재방문 화면에서 최신 보고서가 보이는지 대조하기","기온판에 보존한 기록이 재방문 화면에서 바로 보이지 않았다. 다음 배포에서는 파일 버전과 실제 표시값을 함께 확인한다.",imported]
];
