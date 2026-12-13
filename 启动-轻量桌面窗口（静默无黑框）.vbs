On Error Resume Next
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = dir
If Err.Number <> 0 Then
  MsgBox "PixelVault cannot switch to project directory: " & dir & vbCrLf & Err.Description, vbCritical, "PixelVault"
  WScript.Quit 1
End If
hasNode = shell.Run("cmd.exe /c where node >nul 2>&1", 0, True)
If hasNode <> 0 Then
  MsgBox "Node.js 18+ was not found on PATH. Please install Node.js from https://nodejs.org/", vbExclamation, "PixelVault"
  WScript.Quit 1
End If
shell.Run "node server\launch-app.mjs", 0, False
If Err.Number <> 0 Then
  MsgBox "Failed to start PixelVault: " & Err.Description, vbCritical, "PixelVault"
  WScript.Quit 1
End If
