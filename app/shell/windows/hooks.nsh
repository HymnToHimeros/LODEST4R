; Taking LODEST4R off this computer also takes back the permission for each listener, if one was given.
; The listener does that itself. Windows asks once for each, because the permission belongs to the whole computer.
; An update keeps the permission.
!macro LODEST4R_FORGET FILE
  ${If} ${FileExists} "$PROGRAMFILES64\LODEST4R listening\${FILE}"
  ${AndIf} ${FileExists} "$INSTDIR\${FILE}"
    ExecShellWait "runas" "$INSTDIR\${FILE}" "forget" SW_HIDE
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "LODEST4R"
    !insertmacro LODEST4R_FORGET "lodest4r-traffic.exe"
    !insertmacro LODEST4R_FORGET "lodest4r-trafficstarrail.exe"
    !insertmacro LODEST4R_FORGET "lodest4r-trafficzenless.exe"
  ${EndIf}
!macroend
