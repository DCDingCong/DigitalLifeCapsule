Component({
  data: {
    items: [
      { key: 'lives', pagePath: '/pages/lives', text: '生命' },
      { key: 'recent', pagePath: '/pages/recent', text: '最近' },
      { key: 'account', pagePath: '/pages/account', text: '我的' },
    ],
    selected: 0,
  },
  methods: {
    switchTab(event) {
      const { index, path } = event.currentTarget.dataset
      if (index === this.data.selected)
        return

      this.setData({
        selected: index,
      })

      wx.switchTab({
        url: path,
      })
    },
  },
})
