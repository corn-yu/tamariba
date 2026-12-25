; 入れ終わったら開く。いつものやり方（Windows の画面をまねて開く）は「パラメーターが間違っています」で止まるパソコンがあったので、直接開く
!macro customInstall
  ${ifNot} ${Silent}
    HideWindow
    Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
  ${endIf}
!macroend
