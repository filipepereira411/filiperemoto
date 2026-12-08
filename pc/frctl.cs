/* ============================================================
   frctl.cs — motor de captura de ecrã e de entrada (Windows)
   ------------------------------------------------------------
   Mesmo protocolo do worker.ps1, mas compilado uma única vez
   para frctl.exe com o csc.exe do .NET Framework. Arranca em
   milissegundos (o PowerShell demora dezenas de segundos a
   arrancar em algumas máquinas) e não depende de ExecutionPolicy.

   Protocolo (linha por linha):
     stdin   {"op":"move","x":..,"y":..}
             {"op":"down","b":"left|right|middle"}
             {"op":"up","b":"..."}
             {"op":"wheel","d":-1|1}
             {"op":"kdown","vk":65,"ext":false}
             {"op":"kup","vk":65,"ext":false}
             {"op":"type","ch":65}
             {"op":"shot","q":55}
             {"op":"ping","ts":123}
     stdout  SIZE x y w h
             FRAME x y w h <base64jpeg>
             PONG <ts>
             ERR <mensagem>

   Compilar:
     csc.exe /nologo /optimize+ /r:System.Drawing.dll /out:frctl.exe frctl.cs
   ============================================================ */

using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

static class Native
{
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extra);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int index);

    [StructLayout(LayoutKind.Sequential)]
    public struct KEYBDINPUT
    {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct INPUT
    {
        [FieldOffset(0)] public uint type;
        [FieldOffset(4)] public KEYBDINPUT ki;
    }

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint SendInput(uint n, INPUT[] inputs, int size);

    public static void TypeUnicode(ushort ch)
    {
        INPUT[] arr = new INPUT[2];
        arr[0].type = 1;
        arr[0].ki.wScan = ch;
        arr[0].ki.dwFlags = 0x0004;                  // KEYEVENTF_UNICODE
        arr[1].type = 1;
        arr[1].ki.wScan = ch;
        arr[1].ki.dwFlags = 0x0004 | 0x0002;         // UNICODE | KEYUP
        SendInput(2, arr, Marshal.SizeOf(typeof(INPUT)));
    }

    public const int SM_XVIRTUALSCREEN = 76;
    public const int SM_YVIRTUALSCREEN = 77;
    public const int SM_CXVIRTUALSCREEN = 78;
    public const int SM_CYVIRTUALSCREEN = 79;

    public static Rectangle VirtualScreen()
    {
        int x = GetSystemMetrics(SM_XVIRTUALSCREEN);
        int y = GetSystemMetrics(SM_YVIRTUALSCREEN);
        int w = GetSystemMetrics(SM_CXVIRTUALSCREEN);
        int h = GetSystemMetrics(SM_CYVIRTUALSCREEN);
        if (w <= 0 || h <= 0) return new Rectangle(0, 0, 1280, 720);
        return new Rectangle(x, y, w, h);
    }
}

static class Program
{
    static StreamWriter O;
    static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    /* reutilizados entre capturas: evitar recompilar e realocar a cada frame */
    static ImageCodecInfo JpegCodec;
    static EncoderParameters JpegParams;
    static Bitmap Frame;
    static Graphics FrameG;
    static int FrameW, FrameH;

    static void Reply(string s)
    {
        O.Write(s);
        O.Write('\n');
        O.Flush();
    }

    /* --- leitura mínima de JSON: só os campos que usamos --- */
    static string Raw(string json, string key)
    {
        int i = json.IndexOf("\"" + key + "\"", StringComparison.Ordinal);
        if (i < 0) return null;
        i = json.IndexOf(':', i + key.Length + 2);
        if (i < 0) return null;
        i++;
        while (i < json.Length && (json[i] == ' ' || json[i] == '\t')) i++;
        if (i >= json.Length) return null;
        if (json[i] == '"')
        {
            int start = ++i;
            while (i < json.Length && json[i] != '"')
            {
                if (json[i] == '\\') i++;
                i++;
            }
            return json.Substring(start, Math.Min(i, json.Length) - start);
        }
        int end = i;
        while (end < json.Length && json[end] != ',' && json[end] != '}' && json[end] != ' ') end++;
        return json.Substring(i, end - i);
    }

    static int Int(string json, string key, int fallback)
    {
        string v = Raw(json, key);
        int n;
        if (v != null && int.TryParse(v, NumberStyles.Integer, Inv, out n)) return n;
        return fallback;
    }

    static bool Bool(string json, string key)
    {
        string v = Raw(json, key);
        return v != null && v.Trim().ToLowerInvariant() == "true";
    }

    static string Str(string json, string key)
    {
        return Raw(json, key) ?? "";
    }

    static void Shoot(int quality)
    {
        Rectangle vs = Native.VirtualScreen();

        if (Frame == null || FrameW != vs.Width || FrameH != vs.Height)
        {
            if (FrameG != null) FrameG.Dispose();
            if (Frame != null) Frame.Dispose();
            FrameW = vs.Width;
            FrameH = vs.Height;
            Frame = new Bitmap(FrameW, FrameH);
            FrameG = Graphics.FromImage(Frame);
        }

        FrameG.CopyFromScreen(vs.X, vs.Y, 0, 0, new Size(FrameW, FrameH), CopyPixelOperation.SourceCopy);

        if (JpegCodec == null)
        {
            foreach (ImageCodecInfo c in ImageCodecInfo.GetImageEncoders())
            {
                if (c.MimeType == "image/jpeg") { JpegCodec = c; break; }
            }
        }
        if (JpegParams == null)
        {
            JpegParams = new EncoderParameters(1);
            JpegParams.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 55L);
        }
        JpegParams.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, (long)quality);

        using (MemoryStream ms = new MemoryStream(256 * 1024))
        {
            if (JpegCodec != null) Frame.Save(ms, JpegCodec, JpegParams);
            else Frame.Save(ms, ImageFormat.Jpeg);

            string b64 = Convert.ToBase64String(ms.GetBuffer(), 0, (int)ms.Length);
            Reply(string.Format(Inv, "FRAME {0} {1} {2} {3} {4}", vs.X, vs.Y, vs.Width, vs.Height, b64));
        }
    }

    static void MouseButton(string b, bool down)
    {
        uint flag;
        if (b == "right") flag = down ? 0x0008u : 0x0010u;
        else if (b == "middle") flag = down ? 0x0020u : 0x0040u;
        else flag = down ? 0x0002u : 0x0004u;
        Native.mouse_event(flag, 0, 0, 0, UIntPtr.Zero);
    }

    static void Main()
    {
        try { Native.SetProcessDPIAware(); } catch { }

        /* stdout em UTF-8 sem BOM; stdin em UTF-8 */
        O = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false), 8192);
        O.AutoFlush = true;
        TextReader input = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false), false, 8192);

        Rectangle vs0 = Native.VirtualScreen();
        Reply(string.Format(Inv, "SIZE {0} {1} {2} {3}", vs0.X, vs0.Y, vs0.Width, vs0.Height));

        string line;
        while ((line = input.ReadLine()) != null)
        {
            if (line.Trim().Length == 0) continue;
            try
            {
                string op = Str(line, "op");
                switch (op)
                {
                    case "move":
                        Native.SetCursorPos(Int(line, "x", 0), Int(line, "y", 0));
                        break;
                    case "down":
                        MouseButton(Str(line, "b"), true);
                        break;
                    case "up":
                        MouseButton(Str(line, "b"), false);
                        break;
                    case "wheel":
                    {
                        int d = Int(line, "d", 1) >= 0 ? 1 : -1;
                        uint amount = (uint)(120 * d);
                        Native.mouse_event(0x0800, 0, 0, amount, UIntPtr.Zero);
                        break;
                    }
                    case "kdown":
                    {
                        uint f = Bool(line, "ext") ? 1u : 0u;
                        Native.keybd_event((byte)Int(line, "vk", 0), 0, f, UIntPtr.Zero);
                        break;
                    }
                    case "kup":
                    {
                        uint f = Bool(line, "ext") ? 3u : 2u;
                        Native.keybd_event((byte)Int(line, "vk", 0), 0, f, UIntPtr.Zero);
                        break;
                    }
                    case "type":
                        Native.TypeUnicode((ushort)Int(line, "ch", 0));
                        break;
                    case "shot":
                        Shoot(Int(line, "q", 55));
                        break;
                    case "ping":
                        Reply("PONG " + Str(line, "ts"));
                        break;
                }
            }
            catch (Exception ex)
            {
                Reply("ERR " + ex.Message.Replace("\r", " ").Replace("\n", " "));
            }
        }
    }
}
