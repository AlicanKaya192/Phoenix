; What Phoenix's installer does beside Tauri's own steps.

; The core lets its agents end before it goes, so its program may be in use for
; a while after the window has closed. Nothing is ended here.
!macro NSIS_HOOK_PREINSTALL
  Push $0
  Push $1
  StrCpy $0 0
  phoenix_look:
    IfFileExists "$INSTDIR\phoenixd.exe" 0 phoenix_free
    ClearErrors
    FileOpen $1 "$INSTDIR\phoenixd.exe" a
    IfErrors phoenix_used
    FileClose $1
    Goto phoenix_free
  phoenix_used:
    IntOp $0 $0 + 1
    IntCmp $0 60 phoenix_free
    Sleep 500
    Goto phoenix_look
  phoenix_free:
  ClearErrors
  Pop $1
  Pop $0
!macroend
