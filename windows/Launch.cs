using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;
class Launch {
 [STAThread]static void Main(){
  try{
   string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Focus Clock");
   string folder=Path.Combine(root,"desktop-BUILDID");
   Directory.CreateDirectory(root);
   if(!Directory.Exists(folder)){
    string tmp=Path.Combine(root,Guid.NewGuid().ToString("N"));
    using(var data=Assembly.GetExecutingAssembly().GetManifestResourceStream("ClockPackage"))
    using(var zip=new ZipArchive(data,ZipArchiveMode.Read))zip.ExtractToDirectory(tmp);
    try{Directory.Move(tmp,folder);}catch(IOException){if(!Directory.Exists(folder))throw;}
   }
   Process.Start(new ProcessStartInfo(Path.Combine(folder,"FocusClock.exe")){WorkingDirectory=folder,UseShellExecute=false});
  }catch(Exception ex){MessageBox.Show(ex.Message,"Focus Clock");}
 }
}
