import React from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination, Autoplay } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import "./Home.css"; // Ensure your CSS is linked
import logo from "../../assets/images/construction-logo.png";

const HomeScreen: React.FC = () => {
    // State for password visibility

    return (
        <main>
            {/* Top Right Login Button */}


            <div className="login-page">
                <div className="login-content">
                    {/* Swiper Slider */}
                    <Swiper
                        modules={[Pagination, Autoplay]}
                        autoplay={{ delay: 5000, disableOnInteraction: false }}
                        pagination={{ clickable: true }}
                        className="swiper"
                    >
                        <SwiperSlide>
                            {/* <img src={logo} alt="construction-erp-logo" /> */}
                            <img alt="Your Logo Here" />                            <h1 className="swiper-heading">Create invoices easily</h1>
                            <p className="para-medium">
                                Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
                            </p>
                        </SwiperSlide>
                        <SwiperSlide>
                            {/* <img src={logo} alt="construction-erp-logo" /> */}
                            <img alt="Your Logo Here" />                            <h1 className="swiper-heading">Track your projects effortlessly</h1>
                            <p className="para-medium">
                                Manage and track all your construction projects in one place with ease.
                            </p>
                        </SwiperSlide>
                        <SwiperSlide>
                            {/* <img src={logo} alt="construction-erp-logo" /> */}
                            <img alt="Your Logo Here" />                            <h1 className="swiper-heading">Simplify your workflow</h1>
                            <p className="para-medium">
                                A powerful ERP system to automate tasks and improve efficiency.
                            </p>
                        </SwiperSlide>
                    </Swiper>
                    <div >
                        <a href="/login" className="login-link">
                            Already Having an Account? Click here to Login!
                        </a>
                    </div>
                </div>
            </div>
        </main>
    );
};

export { HomeScreen };
