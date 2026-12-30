using System;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class Clock : Form {
    readonly WebView2 view=new WebView2();
    readonly string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"FocusClockCommunity","Profile");
    Form mini;
    WebView2 readout;
    string lastText="";
    FormWindowState prior;
    Rectangle bounds;
    const string origin="https://clock.local";
    [STAThread]
    static void Main(){
        bool first;
        using(var guard=new Mutex(true,@"Local\FocusClockCommunity-180C1D61",out first)){
            if(!first){
                foreach(var p in System.Diagnostics.Process.GetProcessesByName("FocusClock")){
                    if(p.MainWindowHandle!=IntPtr.Zero){
                        if(IsIconic(p.MainWindowHandle)) ShowWindow(p.MainWindowHandle,9);
                        SetForegroundWindow(p.MainWindowHandle);break;
                    }
                }
                return;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Clock());
        }
    }
    [System.Runtime.InteropServices.DllImport("user32.dll")]static extern bool ShowWindow(IntPtr h,int cmd);
    [System.Runtime.InteropServices.DllImport("user32.dll")]static extern bool IsIconic(IntPtr h);
    [System.Runtime.InteropServices.DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr h);
    public Clock(){
        Text="Focus Clock"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(239,237,231);
        StartPosition=FormStartPosition.CenterScreen;
        var screen=Screen.PrimaryScreen.WorkingArea;
        Size=new Size(Math.Min(1300,screen.Width-36),Math.Min(800,screen.Height-36));
        MinimumSize=new Size(360,440);
        view.Dock=DockStyle.Fill;view.DefaultBackgroundColor=BackColor;Controls.Add(view);
    }
    protected override async void OnShown(EventArgs e){
        base.OnShown(e);
        try{
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("clock.local",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"assets"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.NavigationStarting+=(s,a)=>{ if(!a.Uri.StartsWith(origin+"/",StringComparison.OrdinalIgnoreCase))a.Cancel=true; };
            core.NewWindowRequested+=(s,a)=>a.Handled=true;
            core.DocumentTitleChanged+=(s,a)=>{ Text=core.DocumentTitle; };
            core.ContainsFullScreenElementChanged+=(s,a)=>{
                if(core.ContainsFullScreenElement){
                    prior=WindowState;bounds=prior==FormWindowState.Normal?Bounds:RestoreBounds;
                    WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;
                    Bounds=Screen.FromControl(this).Bounds;
                }else{
                    FormBorderStyle=FormBorderStyle.Sizable;Bounds=bounds;WindowState=prior;
                }
            };
            core.WebMessageReceived+=async(s,a)=>{
                if(!a.Source.StartsWith(origin+"/",StringComparison.OrdinalIgnoreCase))return;
                var msg=a.TryGetWebMessageAsString();
                if(msg=="toggle"){
                    if(mini!=null){mini.Close();return;}
                    mini=new Form{Text="Mini clock",Icon=Icon,TopMost=true,Size=new Size(328,160),MinimumSize=new Size(255,125),StartPosition=FormStartPosition.CenterScreen,MaximizeBox=false};
                    readout=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=Color.FromArgb(24,24,26)};
                    mini.Controls.Add(readout);
                    mini.FormClosed+=(x,y)=>{mini=null;readout=null;if(!view.IsDisposed)core.PostWebMessageAsString("closed");};
                    mini.Show(this);
                    var child=readout;
                    try{
                        await child.EnsureCoreWebView2Async(env);
                        if(child.IsDisposed)return;
                        var browser=child.CoreWebView2;
                        browser.SetVirtualHostNameToFolderMapping("clock.local",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"assets"),CoreWebView2HostResourceAccessKind.DenyCors);
                        browser.NavigationCompleted+=(x,y)=>browser.PostWebMessageAsString(lastText);
                        browser.Navigate(origin+"/mini.html");
                    }catch(Exception){if(!child.IsDisposed&&mini!=null)mini.Close();}
                }else if(readout!=null&&msg.StartsWith("time=")){
                    lastText=msg.Substring(5);
                    if(readout.CoreWebView2!=null)readout.CoreWebView2.PostWebMessageAsString(lastText);
                }
            };
            core.Navigate(origin+"/index.html");
        }catch(Exception ex){
            MessageBox.Show("Focus Clock could not start. "+ex.Message,"Focus Clock");Close();
        }
    }
}
