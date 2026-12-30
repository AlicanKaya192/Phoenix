; What Phoenix's installer does beside Tauri's own steps.

; Takes a program of an earlier installation away, and goes on trying for half
; a minute. The core lets its agents end before it goes, so its program may be
; in use for a while after the window has closed; and Windows opens a program
; for a moment once it has run: its inventory service was seen to, seconds
; after the core had gone. The installer does not try a second time when it
; cannot write over a file, it stops with a question. A file that is gone is
; only made anew. Nothing is ended here.
!macro PHOENIX_TAKE_AWAY PROGRAM
  StrCpy $0 0
  ${DoWhile} ${FileExists} "$INSTDIR\${PROGRAM}"
    Delete "$INSTDIR\${PROGRAM}"
    IntOp $0 $0 + 1
    ${If} $0 > 120
      ${ExitDo}
    ${EndIf}
    ${If} ${FileExists} "$INSTDIR\${PROGRAM}"
      Sleep 250
    ${EndIf}
  ${Loop}
  ClearErrors
!macroend

!macro NSIS_HOOK_PREINSTALL
  Push $0
  ; Asked before anything is taken away. Tauri asks the same next, and finds
  ; nothing left to ask.
  !insertmacro CheckIfAppIsRunning "$INSTDIR\${MAINBINARYNAME}.exe" "${PRODUCTNAME}"
  !insertmacro PHOENIX_TAKE_AWAY "phoenixd.exe"
  !insertmacro PHOENIX_TAKE_AWAY "phoenix-broker.exe"
  !insertmacro PHOENIX_TAKE_AWAY "phoenix-ear.exe"
  !insertmacro PHOENIX_TAKE_AWAY "phoenix-voice.exe"
  !insertmacro PHOENIX_TAKE_AWAY "${MAINBINARYNAME}.exe"
  Pop $0
!macroend
