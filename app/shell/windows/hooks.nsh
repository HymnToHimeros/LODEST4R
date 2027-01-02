; Until version 1.5.1 the listeners were programs of their own beside LODEST4R. Now they are part of it.
; One that isn't there any more is fine.
; In Windows' own list of programs it is called 1.0 as everywhere. The number it counts up to stays in the program file, where updates look.
; An update never reads this line. Only somebody who runs the installer by hand gets to a page that does, and then it always asks the same.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "${UNINSTKEY}" "DisplayVersion" "1.0"
  Delete "$INSTDIR\lodest4r-traffic.exe"
  Delete "$INSTDIR\lodest4r-trafficstarrail.exe"
  Delete "$INSTDIR\lodest4r-trafficzenless.exe"
!macroend

; Taking LODEST4R off this computer also takes back the permissions to start games and to listen, if they were given. LODEST4R does that itself, and
; Windows asks once, because the permission belongs to the whole computer. An update keeps the permission.
!macro NSIS_HOOK_PREUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "LODEST4R"
  ${EndIf}
  ${If} $UpdateMode <> 1
  ${AndIf} ${FileExists} "$PROGRAMFILES64\LODEST4R starting\*.*"
    ExecShellWait "runas" "$INSTDIR\${MAINBINARYNAME}.exe" "play forget all" SW_HIDE
  ${ElseIf} $UpdateMode <> 1
  ${AndIf} ${FileExists} "$PROGRAMFILES64\LODEST4R listening\*.*"
    ExecShellWait "runas" "$INSTDIR\${MAINBINARYNAME}.exe" "hear forget" SW_HIDE
  ${EndIf}
!macroend
