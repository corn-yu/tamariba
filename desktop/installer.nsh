; 入れ終わったら開く。いつものやり方（Windows の画面をまねて開く）は「パラメーターが間違っています」で止まるパソコンがあったので、直接開く
!macro customInstall
  ; ここまで来たら入れ終わっているので、「途中で止まったときのやり直し」の予約を消す
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\RunOnce" "TamaribaRepair"
  ${if} ${Silent}
    ; 「更新する」ボタンから来たときだけ目印がある。終わらせたついでの入れ替えでは開かない
    ${if} ${FileExists} "$LOCALAPPDATA\Tamariba\reopen"
      Delete "$LOCALAPPDATA\Tamariba\reopen"
      Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
    ${endIf}
  ${else}
    HideWindow
    Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
  ${endIf}
!macroend
