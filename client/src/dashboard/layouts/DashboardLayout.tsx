import { useState } from "react"
import { Outlet, Link, useLocation } from "react-router-dom"
import { IoMdAdd } from "react-icons/io"
import Sidebar from "../components/Sidebar/Sidebar"
import Navbar from "../components/Navbar/Navbar"

const DashboardLayout = () => {
  // حالة التحكم في فتح وإغلاق السايدبار بالجوال
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // دالة لتبديل حالة السايدبار
  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  // دالة لإغلاق السايدبار (سنمررها للسايدبار نفسه)
  const closeSidebar = () => {
    setIsSidebarOpen(false);
  };

  const { pathname } = useLocation()
  // صفحة الإضافة/التحويل نفسها ما بدها الزر العائم
  const onAddPage = pathname.endsWith("/properties/add") || pathname.endsWith("/convert")

  return (
    <div className="flex min-h-screen bg-[#f9f9ff]" dir="rtl">

      {/* السايدبار — مررنا له الحالة ودالة الإغلاق */}
      <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} />

      {/* المحتوى — باقي الشاشة */}
      <div className="flex-1 flex flex-col min-w-0"> {/* min-w-0 تمنع المحتوى من التمدد خارج الشاشة */}

        {/* النافبار — مررنا له دالة الفتح عند الضغط على المنيو */}
        <Navbar onMenuClick={toggleSidebar} />

        <main className="flex-1 p-4 pb-24 lg:p-6 overflow-x-hidden">
          <Outlet />  {/* هنا يتحمل Overview وباقي الصفحات */}
        </main>
      </div>

      {/* على الموبايل والتابلت السايدبار مخفي — زر "إضافة عقار" عائم وثابت تحت، دايماً ظاهر */}
      {!onAddPage && (
        <Link to="/dashboard/properties/add"
          className="lg:hidden fixed bottom-5 left-5 z-[90] flex items-center gap-2 px-5 py-4 rounded-full bg-[#004e80] hover:bg-[#003d6b] text-white text-base font-black shadow-2xl active:scale-95 transition">
          <IoMdAdd size={24} /> إضافة عقار
        </Link>
      )}

    </div>
  )
}

export default DashboardLayout