export type OnlineOrderNotice = {
  title: string
  message: string
  tone: 'success' | 'warning' | 'danger' | 'neutral'
}

export function getOnlineOrderNotice(
  orderStatus: string,
  paymentMethod: string,
  paymentStatus: string,
  orderCode: string,
): OnlineOrderNotice {
  if (orderStatus === 'CANCELLED') {
    return {
      title: 'Đơn hàng đã được hủy',
      message:
        paymentStatus === 'PAID'
          ? `Đơn hàng ${orderCode} đã được hủy. Khoản thanh toán đã ghi nhận trước đó không còn thuộc đơn hàng đang hoạt động.`
          : `Đơn hàng ${orderCode} đã được hủy. Đơn không còn hiệu lực và không phát sinh yêu cầu thanh toán tiền mặt.`,
      tone: 'danger',
    }
  }

  if (paymentMethod === 'BANK_TRANSFER') {
    if (paymentStatus === 'PAID') {
      return {
        title: 'Thanh toán PayOS thành công',
        message: `Đơn hàng ${orderCode} đã được thanh toán qua PayOS.`,
        tone: 'success',
      }
    }
    return {
      title: 'Đơn hàng đang chờ thanh toán',
      message: `Vui lòng hoàn tất thanh toán PayOS cho đơn hàng ${orderCode}.`,
      tone: 'warning',
    }
  }

  if (orderStatus === 'COMPLETED') {
    return {
      title: 'Đơn hàng đã hoàn tất',
      message: `Đơn hàng ${orderCode} đã được giao và hoàn tất. Thanh toán tiền mặt COD được ghi nhận theo quy trình nhận hàng.`,
      tone: 'success',
    }
  }

  if (orderStatus === 'PROCESSING') {
    return {
      title: 'Đơn hàng COD đang chờ giao',
      message: `Đơn hàng ${orderCode} đã được xác nhận và đang chờ giao. Bạn thanh toán tiền mặt cho nhân viên giao hàng khi nhận hàng.`,
      tone: 'success',
    }
  }

  if (orderStatus === 'CONFIRMED') {
    return {
      title: 'Đặt hàng COD thành công',
      message: `Đơn hàng ${orderCode} đã được xác nhận. Bạn thanh toán tiền mặt khi nhận hàng.`,
      tone: 'success',
    }
  }

  return {
    title: 'Đặt hàng COD thành công',
    message: `Đơn hàng ${orderCode} đang chờ xác nhận. Sau khi xác nhận, bạn thanh toán tiền mặt khi nhận hàng.`,
    tone: 'success',
  }
}
