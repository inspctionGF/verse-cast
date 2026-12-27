; Une mise à jour lance aussi la désinstallation : le choix de l'utilisateur doit alors rester.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "VerseCast NDI"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "VerseCast NDI"
  ${endIf}
!macroend
